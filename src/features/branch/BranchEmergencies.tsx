import { useEffect, useMemo, useState } from 'react';
import { MapPinned } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { finalizeEmergencyRequest, listenEmergencyRequests, updateEmergencyStatus, type EmergencyRequest, type EmergencyStatus } from '@/services/emergency.service';
import { BranchMissingCard, BranchPageHeader, useBranchMeta } from './branch-shared';

const statusStyles: Record<EmergencyStatus, string> = {
  pending: 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20',
  dispatched: 'bg-blue-500/10 text-blue-600 border-blue-500/20',
  arriving: 'bg-orange-500/10 text-orange-600 border-orange-500/20',
  completed: 'bg-green-500/10 text-green-600 border-green-500/20',
  cancelled: 'bg-destructive/10 text-destructive border-destructive/20',
};

const toMapUrl = (latitude: number, longitude: number) => `https://www.google.com/maps?q=${latitude},${longitude}`;

export default function BranchEmergencies() {
  const { toast } = useToast();
  const { branchId, branchName } = useBranchMeta();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rows, setRows] = useState<EmergencyRequest[]>([]);

  useEffect(() => {
    if (!branchId) return;
    const unsub = listenEmergencyRequests((items) => {
      const scoped = items
        .filter((item) => item.assignedBranchId === branchId)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setRows(scoped);
    });
    return () => unsub();
  }, [branchId]);

  const summary = useMemo(() => ({
    total: rows.length,
    open: rows.filter((r) => r.status !== 'completed' && r.status !== 'cancelled').length,
    backupPending: rows.filter((r) => (r.backupRequestedCount ?? 0) > 0).length,
  }), [rows]);

  const updateStatus = async (request: EmergencyRequest, next: 'arriving' | 'completed' | 'cancelled') => {
    setBusyId(request.id);
    try {
      if (next === 'completed' || next === 'cancelled') {
        await finalizeEmergencyRequest(request.id, next);
      } else {
        await updateEmergencyStatus(request.id, next);
      }
      toast({ title: `Emergency marked ${next}` });
    } catch {
      toast({ title: 'Failed to update emergency', variant: 'destructive' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6 animate-in-up">
      <BranchPageHeader title="Branch Emergencies" branchName={branchName} branchId={branchId} />
      {!branchId ? <BranchMissingCard /> : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Card className="rounded-2xl"><CardContent className="pt-6"><p className="text-xs text-muted-foreground">Total</p><p className="text-2xl font-bold">{summary.total}</p></CardContent></Card>
            <Card className="rounded-2xl"><CardContent className="pt-6"><p className="text-xs text-muted-foreground">Open</p><p className="text-2xl font-bold">{summary.open}</p></CardContent></Card>
            <Card className="rounded-2xl"><CardContent className="pt-6"><p className="text-xs text-muted-foreground">Backup Pending</p><p className="text-2xl font-bold">{summary.backupPending}</p></CardContent></Card>
          </div>
          <Card className="rounded-2xl border">
            <CardContent className="pt-6">
              <div className="rounded-xl border overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Patient</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Location</TableHead>
                      <TableHead>Backup</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.length === 0 ? (
                      <TableRow><TableCell colSpan={5} className="py-8 text-center text-muted-foreground">No emergencies for this branch</TableCell></TableRow>
                    ) : rows.map((request) => (
                      <TableRow key={request.id}>
                        <TableCell>
                          <p className="font-medium">{request.patientName}</p>
                          <p className="text-xs text-muted-foreground">{request.emergencyType}</p>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={`rounded-full capitalize ${statusStyles[request.status] ?? ''}`}>
                            {request.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <a href={toMapUrl(request.latitude, request.longitude)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-primary underline">
                            <MapPinned className="h-3.5 w-3.5" />
                            Map
                          </a>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {request.backupRequestedCount ? `+${request.backupRequestedCount}` : '-'}
                        </TableCell>
                        <TableCell className="text-right">
                          {request.status === 'dispatched' ? (
                            <Button size="sm" className="rounded-lg" disabled={busyId === request.id} onClick={() => void updateStatus(request, 'arriving')}>
                              Mark arriving
                            </Button>
                          ) : request.status === 'arriving' ? (
                            <Button size="sm" className="rounded-lg" disabled={busyId === request.id} onClick={() => void updateStatus(request, 'completed')}>
                              Complete
                            </Button>
                        ) : request.status === 'completed' || request.status === 'cancelled' ? (
                          <span className="text-xs text-muted-foreground">—</span>
                          ) : (
                            <Button size="sm" variant="outline" className="rounded-lg" disabled={busyId === request.id} onClick={() => void updateStatus(request, 'cancelled')}>
                              Cancel
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

