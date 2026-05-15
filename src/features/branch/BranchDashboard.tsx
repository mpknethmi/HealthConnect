import { useEffect, useMemo, useState } from 'react';
import { Ambulance, Building2, Siren, Users } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { listenAmbulances, type AmbulanceRecord } from '@/services/ambulance.service';
import { listenEmergencyRequests, type EmergencyRequest } from '@/services/emergency.service';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { BranchMissingCard, BranchPageHeader, useBranchMeta } from './branch-shared';

type BranchResourceRow = {
  id: string;
  branchId: string;
  resourceType: string;
  available: number;
  total: number;
};

const statusStyle: Record<string, string> = {
  available: 'text-success border-success/30',
  on_job: 'text-primary border-primary/30',
  off_duty: 'text-muted-foreground border-border',
  maintenance: 'text-warning border-warning/30',
};

export default function BranchDashboard() {
  const { branchId, branchName } = useBranchMeta();
  const [resourceRows, setResourceRows] = useState<BranchResourceRow[]>([]);
  const [emergencies, setEmergencies] = useState<EmergencyRequest[]>([]);
  const [ambulances, setAmbulances] = useState<AmbulanceRecord[]>([]);

  useEffect(() => {
    if (!branchId) return;
    const q = query(collection(db, 'hospitalResources'), where('branchId', '==', branchId));
    const unsub = onSnapshot(q, (snapshot) => {
      const rows = snapshot.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          branchId: String(data.branchId ?? ''),
          resourceType: String(data.resourceType ?? ''),
          available: Number(data.available ?? 0),
          total: Number(data.total ?? 0),
        } satisfies BranchResourceRow;
      });
      setResourceRows(rows);
    });
    return () => unsub();
  }, [branchId]);

  useEffect(() => {
    if (!branchId) return;
    const unsub = listenEmergencyRequests((items) => {
      const scoped = items
        .filter((item) => item.assignedBranchId === branchId)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setEmergencies(scoped);
    });
    return () => unsub();
  }, [branchId]);

  useEffect(() => {
    if (!branchId) return;
    const unsub = listenAmbulances(setAmbulances, undefined, branchId);
    return () => unsub();
  }, [branchId]);

  const summary = useMemo(() => {
    const emergenciesOpen = emergencies.filter((e) => e.status !== 'completed' && e.status !== 'cancelled').length;
    const availableFleet = ambulances.filter((a) => a.operationalStatus === 'available').length;
    const onJobFleet = ambulances.filter((a) => a.operationalStatus === 'on_job').length;
    const resourceAvailable = resourceRows.reduce((acc, item) => acc + item.available, 0);
    return { emergenciesOpen, availableFleet, onJobFleet, resourceAvailable };
  }, [emergencies, ambulances, resourceRows]);

  const latestEmergencies = useMemo(() => emergencies.slice(0, 3), [emergencies]);
  const latestFleet = useMemo(() => ambulances.slice(0, 5), [ambulances]);

  return (
    <div className="space-y-6 animate-in-up">
      <BranchPageHeader title="Branch Dashboard" branchName={branchName} branchId={branchId} />
      {!branchId ? <BranchMissingCard /> : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card className="rounded-2xl">
              <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Open Emergencies</CardTitle></CardHeader>
              <CardContent className="flex items-center justify-between">
                <p className="text-3xl font-bold">{summary.emergenciesOpen}</p>
                <Siren className="h-6 w-6 text-warning" />
              </CardContent>
            </Card>
            <Card className="rounded-2xl">
              <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Available Ambulances</CardTitle></CardHeader>
              <CardContent className="flex items-center justify-between">
                <p className="text-3xl font-bold">{summary.availableFleet}</p>
                <Ambulance className="h-6 w-6 text-success" />
              </CardContent>
            </Card>
            <Card className="rounded-2xl">
              <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">On-job Ambulances</CardTitle></CardHeader>
              <CardContent className="flex items-center justify-between">
                <p className="text-3xl font-bold">{summary.onJobFleet}</p>
                <Users className="h-6 w-6 text-primary" />
              </CardContent>
            </Card>
            <Card className="rounded-2xl">
              <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Resources Available</CardTitle></CardHeader>
              <CardContent className="flex items-center justify-between">
                <p className="text-3xl font-bold">{summary.resourceAvailable}</p>
                <Building2 className="h-6 w-6 text-primary" />
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <Card className="rounded-2xl border">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Latest branch emergencies</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {latestEmergencies.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No emergencies yet.</p>
                ) : latestEmergencies.map((row) => (
                  <div key={row.id} className="rounded-xl border bg-muted/20 px-3 py-2">
                    <p className="text-sm font-medium">{row.patientName} · {row.emergencyType}</p>
                    <p className="text-xs text-muted-foreground">Status: {row.status} · {row.district || 'Unknown district'}</p>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="rounded-2xl border">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Latest branch fleet</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {latestFleet.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No ambulances linked to this branch yet.</p>
                ) : latestFleet.map((row) => (
                  <div key={row.id} className="flex items-center justify-between rounded-xl border bg-muted/20 px-3 py-2">
                    <div>
                      <p className="text-sm font-medium">{row.vehicleNumber}</p>
                      <p className="text-xs text-muted-foreground">{row.driverName}</p>
                    </div>
                    <Badge variant="outline" className={`rounded-full capitalize ${statusStyle[row.operationalStatus] ?? ''}`}>
                      {row.operationalStatus.replace('_', ' ')}
                    </Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

