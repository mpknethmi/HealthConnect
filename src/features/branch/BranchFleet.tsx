import { useEffect, useMemo, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { BranchMissingCard, BranchPageHeader, useBranchMeta } from './branch-shared';
import { listenAmbulances, type AmbulanceRecord } from '@/services/ambulance.service';

export default function BranchFleet() {
  const { branchId, branchName } = useBranchMeta();
  const [rows, setRows] = useState<AmbulanceRecord[]>([]);

  useEffect(() => {
    if (!branchId) return;
    const unsub = listenAmbulances(setRows, undefined, branchId);
    return () => unsub();
  }, [branchId]);

  const summary = useMemo(() => ({
    total: rows.length,
    available: rows.filter((r) => r.operationalStatus === 'available').length,
    onJob: rows.filter((r) => r.operationalStatus === 'on_job').length,
  }), [rows]);

  return (
    <div className="space-y-6 animate-in-up">
      <BranchPageHeader title="Branch Fleet" branchName={branchName} branchId={branchId} />
      {!branchId ? <BranchMissingCard /> : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Card className="rounded-2xl"><CardContent className="pt-6"><p className="text-xs text-muted-foreground">Total</p><p className="text-2xl font-bold">{summary.total}</p></CardContent></Card>
            <Card className="rounded-2xl"><CardContent className="pt-6"><p className="text-xs text-muted-foreground">Available</p><p className="text-2xl font-bold">{summary.available}</p></CardContent></Card>
            <Card className="rounded-2xl"><CardContent className="pt-6"><p className="text-xs text-muted-foreground">On Job</p><p className="text-2xl font-bold">{summary.onJob}</p></CardContent></Card>
          </div>
          <div className="space-y-3">
            {rows.length === 0 ? (
              <Card className="rounded-2xl"><CardContent className="pt-6 text-sm text-muted-foreground">No ambulances in this branch.</CardContent></Card>
            ) : rows.map((row) => (
              <Card key={row.id} className="rounded-2xl border">
                <CardContent className="pt-4 flex items-center justify-between">
                  <div>
                    <p className="font-medium">{row.vehicleNumber}</p>
                    <p className="text-xs text-muted-foreground">{row.driverName} · {row.driverPhone || 'no phone'}</p>
                    {row.liveLatitude && row.liveLongitude ? (
                      <p className="text-xs text-muted-foreground mt-1">
                        {row.liveLatitude.toFixed(6)}, {row.liveLongitude.toFixed(6)}
                      </p>
                    ) : null}
                  </div>
                  <Badge variant="outline" className="rounded-full capitalize">
                    {row.operationalStatus.replace('_', ' ')}
                  </Badge>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

