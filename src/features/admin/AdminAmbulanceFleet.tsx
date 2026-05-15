import { useEffect, useMemo, useState } from 'react';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { useToast } from '@/hooks/use-toast';
import { db } from '@/lib/firebase';
import { addDoc, collection, getDocs, limit, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import {
  createAmbulance,
  deleteAmbulance,
  listenAmbulances,
  updateAmbulance,
  type AmbulanceOperationalStatus,
  type AmbulanceRecord,
} from '@/services/ambulance.service';
import { listenEmergencyRequests, type EmergencyRequest } from '@/services/emergency.service';

const ALL_BRANCHES = 'all';

const opStyles: Record<AmbulanceOperationalStatus, string> = {
  available: 'bg-success/10 text-success border-success/20',
  on_job: 'bg-blue-500/10 text-blue-600 border-blue-500/20',
  off_duty: 'bg-muted text-muted-foreground border-border',
  maintenance: 'bg-warning/10 text-warning border-warning/20',
};

const getFirestoreErrorMessage = (error: unknown, fallback: string) => {
  const message = (typeof error === 'object' && error !== null && 'message' in error) ? String(error.message) : '';
  if (message.includes('Missing or insufficient permissions')) {
    return 'Firestore rules are blocking access.';
  }
  return message || fallback;
};

const normalizeTenDigitPhone = (value: string) => value.replace(/\D/g, '').slice(0, 10);
const normalizeEmail = (value: string) => value.trim().toLowerCase();
const isValidEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

type BranchOption = { id: string; name: string };

export default function AdminAmbulanceFleet() {
  const { toast } = useToast();
  const [rows, setRows] = useState<AmbulanceRecord[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [branchFilter, setBranchFilter] = useState(ALL_BRANCHES);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AmbulanceRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AmbulanceRecord | null>(null);
  const [saving, setSaving] = useState(false);

  const [branchId, setBranchId] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [crewEmail, setCrewEmail] = useState('');
  const [crewPassword, setCrewPassword] = useState('');
  const [operationalStatus, setOperationalStatus] = useState<AmbulanceOperationalStatus>('available');
  const [mapAmbulanceId, setMapAmbulanceId] = useState<string>('');
  const [emergencyRequests, setEmergencyRequests] = useState<EmergencyRequest[]>([]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const snap = await getDocs(collection(db, 'branches'));
        if (cancelled) return;
        const opts = snap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return { id: d.id, name: String(data.name ?? 'Branch') };
        });
        setBranches(opts.sort((a, b) => a.name.localeCompare(b.name)));
      } catch {
        setBranches([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setLoading(true);
    const unsub = listenAmbulances(
      (list) => {
        setRows(list);
        setLoading(false);
      },
      (e) => {
        setLoading(false);
        toast({
          title: 'Failed to load ambulances',
          description: getFirestoreErrorMessage(e, 'Check Firebase.'),
          variant: 'destructive',
        });
      },
      branchFilter === ALL_BRANCHES ? null : branchFilter,
    );
    return () => unsub();
  }, [toast, branchFilter]);

  useEffect(() => {
    const unsub = listenEmergencyRequests((items) => {
      setEmergencyRequests(items);
    });
    return () => unsub();
  }, []);

  const filtered = useMemo(() => rows, [rows]);
  const liveRows = useMemo(
    () => rows.filter((r) => Number.isFinite(r.liveLatitude) && Number.isFinite(r.liveLongitude)),
    [rows],
  );
  const mapTarget = useMemo(
    () => rows.find((r) => r.id === mapAmbulanceId) ?? liveRows[0] ?? rows[0] ?? null,
    [rows, liveRows, mapAmbulanceId],
  );
  const destinationRequest = useMemo(() => {
    if (!mapTarget?.currentEmergencyId) return null;
    return emergencyRequests.find((r) => r.id === mapTarget.currentEmergencyId) ?? null;
  }, [mapTarget, emergencyRequests]);
  const canShowRoute = Boolean(
    mapTarget &&
    destinationRequest &&
    Number.isFinite(mapTarget.liveLatitude) &&
    Number.isFinite(mapTarget.liveLongitude) &&
    Number.isFinite(destinationRequest.latitude) &&
    Number.isFinite(destinationRequest.longitude),
  );
  const liveMapSrc = useMemo(() => {
    if (!mapTarget || !Number.isFinite(mapTarget.liveLatitude) || !Number.isFinite(mapTarget.liveLongitude)) {
      return null;
    }
    const liveLat = Number(mapTarget.liveLatitude);
    const liveLng = Number(mapTarget.liveLongitude);
    if (
      destinationRequest &&
      Number.isFinite(destinationRequest.latitude) &&
      Number.isFinite(destinationRequest.longitude)
    ) {
      const destLat = Number(destinationRequest.latitude);
      const destLng = Number(destinationRequest.longitude);
      const minLng = Math.min(liveLng, destLng) - 0.01;
      const minLat = Math.min(liveLat, destLat) - 0.01;
      const maxLng = Math.max(liveLng, destLng) + 0.01;
      const maxLat = Math.max(liveLat, destLat) + 0.01;
      return `https://www.openstreetmap.org/export/embed.html?bbox=${minLng}%2C${minLat}%2C${maxLng}%2C${maxLat}&layer=mapnik&marker=${liveLat}%2C${liveLng}`;
    }
    return `https://www.openstreetmap.org/export/embed.html?bbox=${liveLng - 0.01}%2C${liveLat - 0.01}%2C${liveLng + 0.01}%2C${liveLat + 0.01}&layer=mapnik&marker=${liveLat}%2C${liveLng}`;
  }, [mapTarget, destinationRequest]);

  const openCreate = () => {
    setEditing(null);
    setBranchId(branches[0]?.id ?? '');
    setVehicleNumber('');
    setDriverName('');
    setDriverPhone('');
    setCrewEmail('');
    setCrewPassword('');
    setOperationalStatus('available');
    setFormOpen(true);
  };

  const openEdit = (r: AmbulanceRecord) => {
    setEditing(r);
    setBranchId(r.branchId);
    setVehicleNumber(r.vehicleNumber);
    setDriverName(r.driverName);
    setDriverPhone(r.driverPhone);
    setCrewEmail(r.crewEmail);
    setCrewPassword('');
    setOperationalStatus(r.operationalStatus);
    setFormOpen(true);
  };

  const branchNameFor = (id: string) => branches.find((b) => b.id === id)?.name ?? '';

  const handleSave = async () => {
    const bName = branchNameFor(branchId);
    if (!branchId || !vehicleNumber.trim() || !driverName.trim()) {
      toast({ title: 'Branch, vehicle number, and driver name are required', variant: 'destructive' });
      return;
    }
    if (!/^[0-9]{10}$/.test(driverPhone.trim())) {
      toast({ title: 'Invalid driver phone', description: 'Enter exactly 10 digits.', variant: 'destructive' });
      return;
    }
    if (!isValidEmail(crewEmail)) {
      toast({ title: 'Invalid login email', description: 'Enter a valid email address.', variant: 'destructive' });
      return;
    }
    if (!editing && crewPassword.trim().length < 6) {
      toast({ title: 'Invalid login password', description: 'Password must be at least 6 characters.', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      const normalizedCrewEmail = normalizeEmail(crewEmail);
      if (editing) {
        await updateAmbulance(editing.id, {
          branchId,
          branchName: bName,
          vehicleNumber: vehicleNumber.trim(),
          driverName: driverName.trim(),
          driverPhone: driverPhone.trim(),
          crewEmail: normalizedCrewEmail,
          operationalStatus,
        });
        const existingCrew = await getDocs(query(collection(db, 'users'), where('ambulanceId', '==', editing.id), limit(1)));
        if (!existingCrew.empty) {
          await updateDoc(existingCrew.docs[0].ref, {
            email: normalizedCrewEmail,
            emailLower: normalizedCrewEmail,
            name: driverName.trim() || vehicleNumber.trim(),
            phone: driverPhone.trim(),
            ...(crewPassword.trim() ? { accountPassword: crewPassword.trim() } : {}),
            updatedAt: serverTimestamp(),
          });
        } else {
          await addDoc(collection(db, 'users'), {
            name: driverName.trim() || vehicleNumber.trim(),
            email: normalizedCrewEmail,
            emailLower: normalizedCrewEmail,
            role: 'ambulance',
            status: 'active',
            phone: driverPhone.trim(),
            ambulanceId: editing.id,
            branchId,
            accountPassword: crewPassword.trim() || 'changeme123',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        toast({ title: 'Ambulance updated' });
      } else {
        const userTaken = await getDocs(query(collection(db, 'users'), where('emailLower', '==', normalizedCrewEmail), limit(1)));
        if (!userTaken.empty) {
          toast({ title: 'Login email already exists', description: 'Use another email for this ambulance.', variant: 'destructive' });
          setSaving(false);
          return;
        }
        const ambulanceId = await createAmbulance({
          branchId,
          branchName: bName,
          vehicleNumber: vehicleNumber.trim(),
          driverName: driverName.trim(),
          driverPhone: driverPhone.trim(),
          crewEmail: normalizedCrewEmail,
          operationalStatus,
        });
        await addDoc(collection(db, 'users'), {
          name: driverName.trim() || vehicleNumber.trim(),
          email: normalizedCrewEmail,
          emailLower: normalizedCrewEmail,
          role: 'ambulance',
          status: 'active',
          phone: driverPhone.trim(),
          ambulanceId,
          branchId,
          accountPassword: crewPassword.trim(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        toast({ title: 'Ambulance added' });
      }
      setFormOpen(false);
    } catch (e) {
      toast({
        title: 'Save failed',
        description: getFirestoreErrorMessage(e, 'Try again.'),
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    if (deleteTarget.operationalStatus === 'on_job') {
      toast({ title: 'Cannot delete', description: 'Vehicle is on an active job.', variant: 'destructive' });
      setDeleteTarget(null);
      return;
    }
    try {
      await deleteAmbulance(deleteTarget.id);
      toast({ title: 'Ambulance removed' });
    } catch (e) {
      toast({
        title: 'Delete failed',
        description: getFirestoreErrorMessage(e, 'Try again.'),
        variant: 'destructive',
      });
    } finally {
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-6 animate-in-up">
      <PageHeader
        title="Ambulance fleet"
        description="Register vehicles by branch, driver contacts, login credentials, and monitor live location."
      >
        <Button className="rounded-xl" onClick={openCreate}>
          <Plus className="mr-2 h-4 w-4" />
          Add ambulance
        </Button>
      </PageHeader>

      <Card className="rounded-2xl border">
        <CardContent className="pt-6">
          <div className="mb-4 max-w-xs">
            <Label>Branch filter</Label>
            <Select value={branchFilter} onValueChange={setBranchFilter}>
              <SelectTrigger className="mt-1 rounded-xl">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_BRANCHES}>All branches</SelectItem>
                {branches.map((b) => (
                  <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="rounded-xl border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Vehicle</TableHead>
                  <TableHead>Branch</TableHead>
                  <TableHead>Driver</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Crew email</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && (
                  <TableRow>
                    <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">Loading…</TableCell>
                  </TableRow>
                )}
                {!loading && filtered.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">No ambulances yet</TableCell>
                  </TableRow>
                )}
                {!loading &&
                  filtered.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium">{r.vehicleNumber}</TableCell>
                      <TableCell>{r.branchName || r.branchId}</TableCell>
                      <TableCell>{r.driverName}</TableCell>
                      <TableCell>{r.driverPhone || '—'}</TableCell>
                      <TableCell className="text-muted-foreground">{r.crewEmail || '—'}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={`rounded-full capitalize ${opStyles[r.operationalStatus]}`}>
                          {r.operationalStatus.replace('_', ' ')}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon" className="rounded-lg" onClick={() => openEdit(r)} aria-label="Edit">
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="rounded-lg text-destructive"
                          onClick={() => setDeleteTarget(r)}
                          aria-label="Delete"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-2xl border">
        <CardContent className="pt-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium">Live fleet map</p>
              <p className="text-xs text-muted-foreground">Realtime ambulance GPS from the ambulance dashboard.</p>
            </div>
            <div className="w-full sm:w-80">
              <Select value={mapTarget?.id ?? ''} onValueChange={setMapAmbulanceId}>
                <SelectTrigger className="rounded-xl"><SelectValue placeholder="Select ambulance" /></SelectTrigger>
                <SelectContent>
                  {rows.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.vehicleNumber} — {r.driverName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          {mapTarget ? (
            <div className="overflow-hidden rounded-xl border">
              {liveMapSrc ? (
                <iframe
                  title="Ambulance live map"
                  className="h-[320px] w-full"
                  loading="lazy"
                  src={liveMapSrc}
                />
              ) : (
                <div className="flex h-[320px] items-center justify-center bg-muted/20 px-4 text-sm text-muted-foreground">
                  No GPS coordinates yet for this ambulance. Open ambulance dashboard and allow location permission.
                </div>
              )}
              <div className="border-t bg-muted/20 px-3 py-2 text-xs text-muted-foreground">
                {mapTarget.vehicleNumber} · {mapTarget.driverName} · last update {mapTarget.liveAt ? new Date(mapTarget.liveAt).toLocaleTimeString() : '—'}
                {Number.isFinite(mapTarget.liveLatitude) && Number.isFinite(mapTarget.liveLongitude) ? (
                  <span className="ml-2 text-foreground">
                    · {Number(mapTarget.liveLatitude).toFixed(6)}, {Number(mapTarget.liveLongitude).toFixed(6)}
                  </span>
                ) : null}
                {destinationRequest ? (
                  <span className="ml-2 text-foreground">
                    · destination {destinationRequest.latitude.toFixed(4)}, {destinationRequest.longitude.toFixed(4)}
                  </span>
                ) : null}
                {canShowRoute ? (
                  <a
                    className="ml-2 text-primary underline"
                    href={`https://www.google.com/maps/dir/?api=1&origin=${mapTarget.liveLatitude},${mapTarget.liveLongitude}&destination=${destinationRequest!.latitude},${destinationRequest!.longitude}&travelmode=driving`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open route
                  </a>
                ) : null}
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No live location yet. Driver dashboard starts publishing after assignment.</p>
          )}
        </CardContent>
      </Card>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="w-[95vw] max-w-md max-h-[90vh] overflow-y-auto rounded-2xl p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit ambulance' : 'Add ambulance'}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div>
              <Label>Branch</Label>
              <Select value={branchId} onValueChange={setBranchId}>
                <SelectTrigger className="mt-1 rounded-xl"><SelectValue placeholder="Select branch" /></SelectTrigger>
                <SelectContent>
                  {branches.map((b) => (
                    <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Vehicle number</Label>
              <Input value={vehicleNumber} onChange={(e) => setVehicleNumber(e.target.value)} className="mt-1 rounded-xl" placeholder="e.g. TN-01-AB-1234" />
            </div>
            <div>
              <Label>Driver name</Label>
              <Input value={driverName} onChange={(e) => setDriverName(e.target.value)} className="mt-1 rounded-xl" />
            </div>
            <div>
              <Label>Driver phone</Label>
              <Input
                value={driverPhone}
                onChange={(e) => setDriverPhone(normalizeTenDigitPhone(e.target.value))}
                className="mt-1 rounded-xl"
                inputMode="numeric"
                maxLength={10}
                placeholder="10-digit phone"
              />
            </div>
            <div>
              <Label>Login email</Label>
              <Input
                value={crewEmail}
                onChange={(e) => setCrewEmail(e.target.value)}
                className="mt-1 rounded-xl"
                placeholder="ambulance.login@hospital.com"
              />
            </div>
            <div>
              <Label>{editing ? 'Login password (leave blank to keep current)' : 'Login password'}</Label>
              <Input
                type="password"
                value={crewPassword}
                onChange={(e) => setCrewPassword(e.target.value)}
                className="mt-1 rounded-xl"
                placeholder={editing ? '••••••' : 'Minimum 6 characters'}
              />
            </div>
            <div>
              <Label>Operational status</Label>
              <Select value={operationalStatus} onValueChange={(v) => setOperationalStatus(v as AmbulanceOperationalStatus)}>
                <SelectTrigger className="mt-1 rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="available">Available</SelectItem>
                  <SelectItem value="off_duty">Off duty</SelectItem>
                  <SelectItem value="maintenance">Maintenance</SelectItem>
                  <SelectItem value="on_job" disabled>On job (set by dispatch)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" className="rounded-xl" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button className="rounded-xl" disabled={saving} onClick={() => void handleSave()}>{saving ? 'Saving…' : 'Save'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete ambulance?"
        description={deleteTarget ? `Remove ${deleteTarget.vehicleNumber} from the fleet?` : ''}
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
