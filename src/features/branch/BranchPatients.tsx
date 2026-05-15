import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { db } from '@/lib/firebase';
import { BranchMissingCard, BranchPageHeader, useBranchMeta } from './branch-shared';

type PatientRow = {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  status?: string;
};

type AppointmentRow = {
  patientId: string;
  patientName: string;
  date: string;
  time: string;
};

export default function BranchPatients() {
  const { branchId, branchName } = useBranchMeta();
  const [patients, setPatients] = useState<PatientRow[]>([]);
  const [appointments, setAppointments] = useState<AppointmentRow[]>([]);

  useEffect(() => {
    if (!branchId) return;
    const q = query(collection(db, 'users'), where('branchId', '==', branchId));
    const unsub = onSnapshot(q, (snapshot) => {
      const rows = snapshot.docs
        .map((d) => {
          const item = d.data() as Record<string, unknown>;
          const role = String(item.role ?? '').toLowerCase();
          if (role !== 'patient' && role !== 'inpatient' && role !== 'outpatient') return null;
          return {
            id: d.id,
            name: String(item.name ?? 'Patient'),
            email: typeof item.email === 'string' ? item.email : undefined,
            phone: typeof item.phone === 'string' ? item.phone : undefined,
            status: typeof item.status === 'string' ? item.status : undefined,
          } satisfies PatientRow;
        })
        .filter((v): v is PatientRow => Boolean(v));
      setPatients(rows);
    });
    return () => unsub();
  }, [branchId]);

  useEffect(() => {
    if (!branchId) return;
    const q = query(collection(db, 'appointments'), where('branchId', '==', branchId));
    const unsub = onSnapshot(q, (snapshot) => {
      const rows = snapshot.docs.map((d) => {
        const item = d.data() as Record<string, unknown>;
        return {
          patientId: String(item.patientId ?? ''),
          patientName: String(item.patientName ?? 'Unknown'),
          date: String(item.date ?? ''),
          time: String(item.time ?? ''),
        } satisfies AppointmentRow;
      });
      setAppointments(rows);
    });
    return () => unsub();
  }, [branchId]);

  const rows = useMemo(() => {
    const visitMap = new Map<string, { visits: number; lastVisit: string }>();
    for (const appt of appointments) {
      const key = appt.patientId || appt.patientName;
      const visitAt = `${appt.date} ${appt.time}`;
      const prev = visitMap.get(key);
      if (!prev) {
        visitMap.set(key, { visits: 1, lastVisit: visitAt });
      } else {
        visitMap.set(key, { visits: prev.visits + 1, lastVisit: prev.lastVisit > visitAt ? prev.lastVisit : visitAt });
      }
    }
    return patients
      .map((p) => ({
        ...p,
        visits: visitMap.get(p.id)?.visits ?? 0,
        lastVisit: visitMap.get(p.id)?.lastVisit ?? '-',
      }))
      .sort((a, b) => b.visits - a.visits);
  }, [patients, appointments]);

  return (
    <div className="space-y-6 animate-in-up">
      <BranchPageHeader title="Branch Patients" branchName={branchName} branchId={branchId} />
      {!branchId ? <BranchMissingCard /> : (
        <Card className="rounded-2xl border">
          <CardContent className="pt-6">
            <div className="rounded-xl border overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Patient</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead>Visits</TableHead>
                    <TableHead>Last visit</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.length === 0 ? (
                    <TableRow><TableCell colSpan={4} className="py-8 text-center text-muted-foreground">No patient records for this branch</TableCell></TableRow>
                  ) : rows.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>
                        <p className="font-medium">{row.name}</p>
                        <p className="text-xs text-muted-foreground">{row.status || 'active'}</p>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">{row.phone || row.email || '-'}</TableCell>
                      <TableCell>{row.visits}</TableCell>
                      <TableCell>{row.lastVisit === '-' ? '-' : row.lastVisit.replace(' ', ' · ')}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

