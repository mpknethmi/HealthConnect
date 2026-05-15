import { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { db } from '@/lib/firebase';
import { BranchMissingCard, BranchPageHeader, useBranchMeta } from './branch-shared';

type DoctorRow = {
  id: string;
  name: string;
  specialty: string;
  availabilityStatus: 'available' | 'unavailable';
  availableDays: string[];
  timeSlots: Array<{ start: string; end: string }>;
};

export default function BranchDoctors() {
  const { branchId, branchName } = useBranchMeta();
  const [rows, setRows] = useState<DoctorRow[]>([]);

  useEffect(() => {
    if (!branchId) return;
    const q = query(collection(db, 'doctors'), where('branchId', '==', branchId));
    const unsub = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map((d) => {
        const item = d.data() as Record<string, unknown>;
        const timeSlots = Array.isArray(item.timeSlots)
          ? item.timeSlots
            .map((s) => ({ start: String((s as Record<string, unknown>).start ?? ''), end: String((s as Record<string, unknown>).end ?? '') }))
            .filter((s) => s.start && s.end)
          : [];
        return {
          id: d.id,
          name: String(item.name ?? 'Doctor'),
          specialty: String(item.specialty ?? 'General Medicine'),
          availabilityStatus: String(item.availabilityStatus ?? 'available') === 'unavailable' ? 'unavailable' : 'available',
          availableDays: Array.isArray(item.availableDays) ? item.availableDays.map((v) => String(v)) : [],
          timeSlots,
        } satisfies DoctorRow;
      });
      setRows(data);
    });
    return () => unsub();
  }, [branchId]);

  return (
    <div className="space-y-6 animate-in-up">
      <BranchPageHeader title="Branch Doctors" branchName={branchName} branchId={branchId} />
      {!branchId ? <BranchMissingCard /> : (
        <div className="space-y-3">
          {rows.length === 0 ? (
            <Card className="rounded-2xl"><CardContent className="pt-6 text-sm text-muted-foreground">No doctors linked to this branch.</CardContent></Card>
          ) : rows.map((doctor) => (
            <Card key={doctor.id} className="rounded-2xl border">
              <CardContent className="pt-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">{doctor.name}</p>
                    <p className="text-xs text-muted-foreground">{doctor.specialty}</p>
                  </div>
                  <Badge variant="outline" className={`rounded-full ${doctor.availabilityStatus === 'available' ? 'text-success border-success/30' : 'text-warning border-warning/30'}`}>
                    {doctor.availabilityStatus}
                  </Badge>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">Days: {doctor.availableDays.length ? doctor.availableDays.join(', ') : 'Not set'}</p>
                <p className="text-xs text-muted-foreground">Slots: {doctor.timeSlots.length ? doctor.timeSlots.map((s) => `${s.start}-${s.end}`).join(', ') : 'Not set'}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

