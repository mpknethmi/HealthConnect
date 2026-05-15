import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { MapPinned } from 'lucide-react';
import { db } from '@/lib/firebase';
import { doc, getDoc } from 'firebase/firestore';
import { listenAmbulances, type AmbulanceRecord } from '@/services/ambulance.service';
import {
  assignEmergencyDispatch,
  fetchBranchesForDispatch,
  finalizeEmergencyRequest,
  listenEmergencyRequests,
  sendCrewInstruction,
  suggestNearestBranch,
  updateEmergencyStatus,
  type BranchDispatchInfo,
  type EmergencyRequest,
  type EmergencyStatus,
} from '@/services/emergency.service';

const ALL_FILTER = 'all';

const statusStyles: Record<EmergencyStatus, string> = {
  pending: 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20',
  dispatched: 'bg-blue-500/10 text-blue-600 border-blue-500/20',
  arriving: 'bg-orange-500/10 text-orange-600 border-orange-500/20',
  completed: 'bg-green-500/10 text-green-600 border-green-500/20',
  cancelled: 'bg-destructive/10 text-destructive border-destructive/20',
};

const getNextAction = (status: EmergencyStatus) => {
  if (status === 'dispatched') return { label: 'Mark arriving', nextStatus: 'arriving' as EmergencyStatus };
  if (status === 'arriving') return { label: 'Mark completed', nextStatus: 'completed' as EmergencyStatus };
  return null;
};

const toMapUrl = (latitude: number, longitude: number) => {
  return `https://www.google.com/maps?q=${latitude},${longitude}`;
};

function DetailField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border bg-muted/30 px-3 py-2">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <div className="mt-0.5 text-sm text-foreground break-words">{children ?? '—'}</div>
    </div>
  );
}

const getFirestoreErrorMessage = (error: unknown, fallback: string) => {
  const message = (typeof error === 'object' && error !== null && 'message' in error) ? String(error.message) : '';
  if (message.includes("Database '(default)' not found")) {
    return 'Firestore is not initialized. Create Firestore Database in Firebase Console.';
  }
  if (message.includes('Missing or insufficient permissions')) {
    return 'Firestore rules are blocking access. Update rules for emergency request reads/writes.';
  }
  if (message.includes('ERR_BLOCKED_BY_CLIENT')) {
    return 'Request blocked by browser extension. Disable adblock/privacy extension for localhost.';
  }
  return message || fallback;
};

function statusBadgeLabel(status: EmergencyStatus) {
  if (status === 'pending') return 'Pending';
  if (status === 'dispatched') return 'Dispatched';
  if (status === 'arriving') return 'Arriving';
  if (status === 'completed') return 'Completed';
  if (status === 'cancelled') return 'Cancelled';
  return status;
}

export default function AdminEmergencyRequests() {
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [requests, setRequests] = useState<EmergencyRequest[]>([]);
  const [ambulances, setAmbulances] = useState<AmbulanceRecord[]>([]);
  const [branches, setBranches] = useState<BranchDispatchInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<EmergencyStatus | typeof ALL_FILTER>(ALL_FILTER);
  const [selectedRequest, setSelectedRequest] = useState<EmergencyRequest | null>(null);
  const [assignRequest, setAssignRequest] = useState<EmergencyRequest | null>(null);
  const [assignBranchId, setAssignBranchId] = useState('');
  const [assignBranchName, setAssignBranchName] = useState('');
  const [neededAmbulances, setNeededAmbulances] = useState(1);
  const [selectedAmbulanceIds, setSelectedAmbulanceIds] = useState<string[]>([]);
  const [branchFreeCount, setBranchFreeCount] = useState<number | null>(null);
  const [assignSubmitting, setAssignSubmitting] = useState(false);
  const [suggestion, setSuggestion] = useState<{ name: string; distanceKm: number; id: string } | null>(null);
  const [crewNote, setCrewNote] = useState('');
  const [sendingCrew, setSendingCrew] = useState(false);

  useEffect(() => {
    setLoading(true);
    const unsub = listenEmergencyRequests((items) => {
      setRequests(items);
      setLoading(false);
      setSelectedRequest((prev) => {
        if (!prev) return null;
        return items.find((r) => r.id === prev.id) ?? null;
      });
      setAssignRequest((prev) => {
        if (!prev) return null;
        return items.find((r) => r.id === prev.id) ?? null;
      });
    }, (error) => {
      setLoading(false);
      toast({
        title: 'Failed to load emergency requests',
        description: getFirestoreErrorMessage(error, 'Please check Firebase setup and try again.'),
        variant: 'destructive',
      });
    });
    return () => unsub();
  }, [toast]);

  useEffect(() => {
    const unsub = listenAmbulances(setAmbulances, undefined, null);
    return () => unsub();
  }, []);

  const loadBranches = useCallback(async () => {
    const list = await fetchBranchesForDispatch();
    setBranches(list);
    return list;
  }, []);

  useEffect(() => {
    void loadBranches();
  }, [loadBranches]);

  const openAssignDialog = useCallback(
    async (req: EmergencyRequest) => {
      const list = branches.length ? branches : await loadBranches();
      const sug = suggestNearestBranch(req.latitude, req.longitude, list);
      setAssignRequest(req);
      setNeededAmbulances(Math.max(1, req.backupRequestedCount ?? req.patientCount));
      setSelectedAmbulanceIds([]);
      setCrewNote('');
      if (sug) {
        setSuggestion({ id: sug.branch.id, name: sug.branch.name, distanceKm: sug.distanceKm });
        setAssignBranchId(sug.branch.id);
        setAssignBranchName(sug.branch.name);
      } else if (list[0]) {
        setSuggestion(null);
        setAssignBranchId(list[0].id);
        setAssignBranchName(list[0].name);
      } else {
        setSuggestion(null);
        setAssignBranchId('');
        setAssignBranchName('');
      }
    },
    [branches, loadBranches],
  );

  useEffect(() => {
    const id = searchParams.get('assign');
    if (!id || !requests.length) return;
    const req = requests.find((r) => r.id === id && r.status === 'pending');
    if (req) {
      void openAssignDialog(req);
      searchParams.delete('assign');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, requests, openAssignDialog, setSearchParams]);

  useEffect(() => {
    if (!assignBranchId) {
      setBranchFreeCount(null);
      return;
    }
    let cancelled = false;
    void (async () => {
      const ref = doc(db, 'hospitalResources', `branch_${assignBranchId}`);
      const s = await getDoc(ref);
      if (cancelled) return;
      if (!s.exists()) {
        setBranchFreeCount(null);
        return;
      }
      const d = s.data() as Record<string, unknown>;
      setBranchFreeCount(Number(d.ambulancesAvailable ?? 0));
    })();
    return () => {
      cancelled = true;
    };
  }, [assignBranchId]);

  const assignableList = useMemo(
    () => ambulances.filter((a) => a.branchId === assignBranchId && a.operationalStatus === 'available'),
    [ambulances, assignBranchId],
  );

  const filteredRequests = useMemo(() => {
    return requests
      .filter((item) => statusFilter === ALL_FILTER || item.status === statusFilter)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [requests, statusFilter]);

  const summary = useMemo(() => {
    return {
      total: requests.length,
      pending: requests.filter((item) => item.status === 'pending').length,
      dispatched: requests.filter((item) => item.status === 'dispatched').length,
      completed: requests.filter((item) => item.status === 'completed').length,
    };
  }, [requests]);

  const ambulanceSummary = useMemo(() => {
    const total = ambulances.length;
    const onJob = ambulances.filter((a) => a.operationalStatus === 'on_job').length;
    const available = ambulances.filter((a) => a.operationalStatus === 'available').length;
    return { total, onJob, available };
  }, [ambulances]);

  const getTimeAgo = (createdAt: string) => {
    const diffSec = Math.max(0, Math.floor((Date.now() - new Date(createdAt).getTime()) / 1000));
    if (diffSec < 60) return `${diffSec}s ago`;
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHours = Math.floor(diffMin / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays}d ago`;
  };

  const transitionStatus = async (request: EmergencyRequest, next: EmergencyStatus) => {
    try {
      if (next === 'completed') {
        await finalizeEmergencyRequest(request.id, 'completed');
      } else {
        await updateEmergencyStatus(request.id, next);
      }
      toast({ title: `Request marked ${next}` });
    } catch (error) {
      toast({
        title: 'Update failed',
        description: getFirestoreErrorMessage(error, 'Please try again.'),
        variant: 'destructive',
      });
    }
  };

  const cancelRequest = async (request: EmergencyRequest) => {
    try {
      await finalizeEmergencyRequest(request.id, 'cancelled');
      toast({ title: 'Request cancelled' });
    } catch (error) {
      toast({
        title: 'Cancel failed',
        description: getFirestoreErrorMessage(error, 'Please try again.'),
        variant: 'destructive',
      });
    }
  };

  const toggleAmbulance = (id: string, checked: boolean) => {
    setSelectedAmbulanceIds((prev) => {
      if (checked) {
        if (prev.includes(id)) return prev;
        if (prev.length >= neededAmbulances) return prev;
        return [...prev, id];
      }
      return prev.filter((x) => x !== id);
    });
  };

  const submitAssign = async () => {
    if (!assignRequest || !assignBranchId) {
      toast({ title: 'Select a branch', variant: 'destructive' });
      return;
    }
    if (selectedAmbulanceIds.length === 0) {
      toast({ title: 'Select at least one ambulance', variant: 'destructive' });
      return;
    }
    if (selectedAmbulanceIds.length !== neededAmbulances) {
      toast({
        title: 'Ambulance count mismatch',
        description: `Select exactly ${neededAmbulances} vehicle(s) for this dispatch (based on your target count).`,
        variant: 'destructive',
      });
      return;
    }
    setAssignSubmitting(true);
    try {
      await assignEmergencyDispatch(assignRequest.id, {
        branchId: assignBranchId,
        branchName: assignBranchName || branches.find((b) => b.id === assignBranchId)?.name || 'Branch',
        ambulanceIds: selectedAmbulanceIds,
        suggestedBranchId: suggestion?.id,
        suggestedBranchName: suggestion?.name,
        suggestedDistanceKm: suggestion?.distanceKm,
      });
      toast({ title: 'Dispatch assigned', description: `${selectedAmbulanceIds.length} ambulance(s) linked to this request.` });
      setAssignRequest(null);
      setSelectedAmbulanceIds([]);
    } catch (e) {
      toast({
        title: 'Assign failed',
        description: getFirestoreErrorMessage(e, 'Check branch resources and ambulance availability.'),
        variant: 'destructive',
      });
    } finally {
      setAssignSubmitting(false);
    }
  };

  const submitCrewInstruction = async () => {
    if (!selectedRequest || !crewNote.trim()) return;
    setSendingCrew(true);
    try {
      await sendCrewInstruction(selectedRequest.id, crewNote);
      toast({ title: 'Instruction sent', description: 'Crew will see this on the live request (when driver app is connected).' });
      setCrewNote('');
    } catch (e) {
      toast({
        title: 'Send failed',
        description: getFirestoreErrorMessage(e, 'Try again.'),
        variant: 'destructive',
      });
    } finally {
      setSendingCrew(false);
    }
  };

  return (
    <div className="space-y-6 animate-in-up">
      <PageHeader
        title="Emergency requests"
        description="Assign nearest-branch ambulances by patient count, advance status, and push crew instructions."
      >
        <Button variant="outline" className="rounded-xl" asChild>
          <Link to="/admin/ambulance-fleet">Ambulance fleet</Link>
        </Button>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
        <Card className="rounded-2xl">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Total requests</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold">{summary.total}</p></CardContent>
        </Card>
        <Card className="rounded-2xl">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Pending</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold text-yellow-600">{summary.pending}</p></CardContent>
        </Card>
        <Card className="rounded-2xl">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Dispatched</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold text-blue-600">{summary.dispatched}</p></CardContent>
        </Card>
        <Card className="rounded-2xl">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Completed</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold text-green-600">{summary.completed}</p></CardContent>
        </Card>
        <Card className="rounded-2xl">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Available ambulances</CardTitle></CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-success">{ambulanceSummary.available}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Total {ambulanceSummary.total} - On job {ambulanceSummary.onJob}
            </p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">On-job ambulances</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold text-blue-600">{ambulanceSummary.onJob}</p></CardContent>
        </Card>
      </div>

      <div className="grid gap-3 sm:grid-cols-1">
        <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as EmergencyStatus | typeof ALL_FILTER)}>
          <SelectTrigger className="rounded-xl"><SelectValue placeholder="Filter status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_FILTER}>All statuses</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="dispatched">Dispatched</SelectItem>
            <SelectItem value="arriving">Arriving</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-2xl border bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Patient</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>People</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Time</TableHead>
              <TableHead>Units</TableHead>
              <TableHead>Location</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Requested</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && (
              <TableRow>
                <TableCell colSpan={10} className="py-8 text-center text-muted-foreground">Loading requests...</TableCell>
              </TableRow>
            )}
            {!loading && filteredRequests.length === 0 && (
              <TableRow>
                <TableCell colSpan={10} className="py-8 text-center text-muted-foreground">No emergency requests</TableCell>
              </TableRow>
            )}
            {!loading && filteredRequests.map((request) => {
              const action = getNextAction(request.status);
              const statusLabel = statusBadgeLabel(request.status);

              return (
                <TableRow
                  key={request.id}
                  className="cursor-pointer hover:bg-muted/50"
                  onClick={() => setSelectedRequest(request)}
                >
                  <TableCell className="font-medium">{request.patientName}</TableCell>
                  <TableCell>{request.phoneNumber || '-'}</TableCell>
                  <TableCell>{request.patientCount}</TableCell>
                  <TableCell>{request.emergencyType}</TableCell>
                  <TableCell className="text-sm">{new Date(request.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</TableCell>
                  <TableCell className="text-sm tabular-nums">{request.assignedUnits?.length ?? 0}</TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <Button
                      variant="ghost"
                      className="h-8 rounded-lg px-2 text-primary"
                      onClick={() => window.open(toMapUrl(request.latitude, request.longitude), '_blank', 'noopener,noreferrer')}
                    >
                      <MapPinned className="mr-1 h-4 w-4" />
                      Map
                    </Button>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className={`rounded-full ${statusStyles[request.status] ?? ''}`}>{statusLabel}</Badge>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{getTimeAgo(request.createdAt)}</TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <div className="flex flex-wrap items-center gap-2">
                      {request.status === 'pending' || ((request.status === 'dispatched' || request.status === 'arriving') && !!request.backupRequestedCount) ? (
                        <Button size="sm" className="rounded-lg" onClick={() => void openAssignDialog(request)}>
                          {request.status === 'pending' ? 'Assign & dispatch' : 'Assign backup'}
                        </Button>
                      ) : null}
                      {action ? (
                        <Button size="sm" variant="secondary" className="rounded-lg" onClick={() => void transitionStatus(request, action.nextStatus)}>
                          {action.label}
                        </Button>
                      ) : null}
                      {request.status !== 'completed' && request.status !== 'cancelled' ? (
                        <Button size="sm" variant="outline" className="rounded-lg" onClick={() => void cancelRequest(request)}>
                          Cancel
                        </Button>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <Dialog open={assignRequest !== null} onOpenChange={(open) => { if (!open) setAssignRequest(null); }}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto rounded-2xl">
          <DialogHeader>
            <DialogTitle>Assign ambulances</DialogTitle>
            <DialogDescription>
              {assignRequest
                ? `${assignRequest.patientName} · ${assignRequest.patientCount} people involved — pick branch and exactly as many vehicles.`
                : ''}
            </DialogDescription>
          </DialogHeader>
          {assignRequest ? (
            <div className="space-y-4">
              {suggestion ? (
                <p className="text-sm text-muted-foreground">
                  Suggested branch: <span className="font-medium text-foreground">{suggestion.name}</span>
                  {' '} (~{suggestion.distanceKm.toFixed(1)} km from incident)
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">Add branch coordinates in Branches to enable auto-suggestion.</p>
              )}
              <div>
                <Label>Branch</Label>
                <Select
                  value={assignBranchId}
                  onValueChange={(id) => {
                    setAssignBranchId(id);
                    const b = branches.find((x) => x.id === id);
                    setAssignBranchName(b?.name ?? '');
                    setSelectedAmbulanceIds([]);
                  }}
                >
                  <SelectTrigger className="mt-1 rounded-xl"><SelectValue placeholder="Select branch" /></SelectTrigger>
                  <SelectContent>
                    {branches.map((b) => (
                      <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {branchFreeCount != null ? (
                  <p className="mt-1 text-xs text-muted-foreground">Ambulances available (resource counter): {branchFreeCount}</p>
                ) : null}
              </div>
              <div>
                <Label>How many ambulances?</Label>
                <Input
                  type="number"
                  min={1}
                  max={20}
                  className="mt-1 rounded-xl"
                  value={neededAmbulances}
                  onChange={(e) => {
                    const n = Math.max(1, Math.min(20, Number(e.target.value) || 1));
                    setNeededAmbulances(n);
                    setSelectedAmbulanceIds((prev) => prev.slice(0, n));
                  }}
                />
                <p className="mt-1 text-xs text-muted-foreground">Defaults to patient count; increase if you need more vehicles than people.</p>
              </div>
              <div>
                <Label className="mb-2 block">Select vehicles ({selectedAmbulanceIds.length}/{neededAmbulances})</Label>
                <div className="max-h-48 space-y-2 overflow-y-auto rounded-xl border p-3">
                  {assignableList.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No available ambulances for this branch. Add vehicles under Ambulance fleet.</p>
                  ) : (
                    assignableList.map((a) => (
                      <label key={a.id} className="flex cursor-pointer items-center gap-2 text-sm">
                        <Checkbox
                          checked={selectedAmbulanceIds.includes(a.id)}
                          onCheckedChange={(c) => toggleAmbulance(a.id, c === true)}
                        />
                        <span className="font-medium">{a.vehicleNumber}</span>
                        <span className="text-muted-foreground">— {a.driverName}</span>
                      </label>
                    ))
                  )}
                </div>
              </div>
            </div>
          ) : null}
          <DialogFooter className="gap-2">
            <Button variant="outline" className="rounded-xl" onClick={() => setAssignRequest(null)}>Close</Button>
            <Button className="rounded-xl" disabled={assignSubmitting} onClick={() => void submitAssign()}>
              {assignSubmitting ? 'Saving…' : 'Confirm dispatch'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={selectedRequest !== null} onOpenChange={(open) => { if (!open) setSelectedRequest(null); }}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto sm:max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle>Request details</DialogTitle>
            <DialogDescription>
              {selectedRequest ? `${selectedRequest.patientName} · ${new Date(selectedRequest.createdAt).toLocaleString()}` : ''}
            </DialogDescription>
          </DialogHeader>
          {selectedRequest ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <DetailField label="Patient name">{selectedRequest.patientName}</DetailField>
              <DetailField label="Patient ID">{selectedRequest.patientId}</DetailField>
              <DetailField label="Phone">{selectedRequest.phoneNumber || '—'}</DetailField>
              <DetailField label="People involved">{selectedRequest.patientCount}</DetailField>
              <DetailField label="Emergency type">{selectedRequest.emergencyType}</DetailField>
              <DetailField label="Status">
                <Badge variant="outline" className={`rounded-full ${statusStyles[selectedRequest.status] ?? ''}`}>
                  {statusBadgeLabel(selectedRequest.status)}
                </Badge>
              </DetailField>
              <div className="sm:col-span-2">
                <DetailField label="Assigned branch">{selectedRequest.assignedBranchName || selectedRequest.suggestedBranchName || '—'}</DetailField>
              </div>
              <div className="sm:col-span-2">
                <DetailField label="Assigned vehicles">
                  {selectedRequest.assignedUnits?.length
                    ? (
                      <ul className="mt-1 list-inside list-disc space-y-0.5">
                        {selectedRequest.assignedUnits.map((u) => (
                          <li key={u.ambulanceId}>{u.vehicleNumber} — {u.driverName}</li>
                        ))}
                      </ul>
                    )
                    : '—'}
                </DetailField>
              </div>
              <div className="sm:col-span-2">
                <DetailField label="Backup request from crew">
                  {selectedRequest.backupRequestedCount ? (
                    <span>
                      +{selectedRequest.backupRequestedCount} ambulance(s)
                      {selectedRequest.backupRequestedReason ? ` — ${selectedRequest.backupRequestedReason}` : ''}
                      {selectedRequest.backupRequestedAt ? (
                        <span className="mt-1 block text-xs text-muted-foreground">
                          Requested {new Date(selectedRequest.backupRequestedAt).toLocaleString()}
                        </span>
                      ) : null}
                    </span>
                  ) : '—'}
                </DetailField>
              </div>
              <div className="sm:col-span-2">
                <DetailField label="Last crew instruction">
                  {selectedRequest.crewInstruction ? (
                    <span>
                      {selectedRequest.crewInstruction}
                      {selectedRequest.crewInstructionAt ? (
                        <span className="mt-1 block text-xs text-muted-foreground">
                          {new Date(selectedRequest.crewInstructionAt).toLocaleString()}
                        </span>
                      ) : null}
                    </span>
                  ) : (
                    '—'
                  )}
                </DetailField>
              </div>
              <div className="sm:col-span-2">
                <DetailField label="Description">{selectedRequest.description?.trim() || '—'}</DetailField>
              </div>
              <div className="sm:col-span-2">
                <DetailField label="Location hint">{selectedRequest.locationHint?.trim() || '—'}</DetailField>
              </div>
              <DetailField label="District">{selectedRequest.district?.trim() || '—'}</DetailField>
              <DetailField label="Coordinates">
                {`${selectedRequest.latitude.toFixed(6)}, ${selectedRequest.longitude.toFixed(6)}`}
              </DetailField>
              <DetailField label="Created">{new Date(selectedRequest.createdAt).toLocaleString()}</DetailField>
              <DetailField label="Last updated">{new Date(selectedRequest.updatedAt).toLocaleString()}</DetailField>
              <div className="sm:col-span-2 flex flex-wrap gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-lg"
                  onClick={() => window.open(toMapUrl(selectedRequest.latitude, selectedRequest.longitude), '_blank', 'noopener,noreferrer')}
                >
                  <MapPinned className="mr-2 h-4 w-4" />
                  Open in Maps
                </Button>
              </div>
              {(selectedRequest.status === 'dispatched' || selectedRequest.status === 'arriving') && selectedRequest.assignedUnits?.length ? (
                <div className="sm:col-span-2 space-y-2 rounded-xl border bg-muted/20 p-3">
                  <Label>Message to all assigned crews</Label>
                  <Textarea
                    value={crewNote}
                    onChange={(e) => setCrewNote(e.target.value)}
                    placeholder="Route update, gate instructions, contact on scene…"
                    className="rounded-xl"
                    rows={3}
                  />
                  <Button type="button" size="sm" className="rounded-lg" disabled={sendingCrew || !crewNote.trim()} onClick={() => void submitCrewInstruction()}>
                    {sendingCrew ? 'Sending…' : 'Send instruction'}
                  </Button>
                </div>
              ) : null}
            </div>
          ) : null}
          {selectedRequest ? (
            <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-end">
              {selectedRequest.status === 'pending' ? (
                <Button type="button" className="rounded-lg" onClick={() => { setSelectedRequest(null); void openAssignDialog(selectedRequest); }}>
                  Assign & dispatch
                </Button>
              ) : null}
              {(selectedRequest.status === 'dispatched' || selectedRequest.status === 'arriving') && selectedRequest.backupRequestedCount ? (
                <Button type="button" className="rounded-lg" onClick={() => { setSelectedRequest(null); void openAssignDialog(selectedRequest); }}>
                  Assign backup
                </Button>
              ) : null}
              {(() => {
                const action = getNextAction(selectedRequest.status);
                return action ? (
                  <Button type="button" className="rounded-lg" onClick={() => void transitionStatus(selectedRequest, action.nextStatus)}>
                    {action.label}
                  </Button>
                ) : null;
              })()}
              {selectedRequest.status !== 'completed' && selectedRequest.status !== 'cancelled' ? (
                <Button type="button" variant="outline" className="rounded-lg" onClick={() => void cancelRequest(selectedRequest)}>
                  Cancel request
                </Button>
              ) : null}
            </DialogFooter>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
