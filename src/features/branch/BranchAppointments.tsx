import { useEffect, useMemo, useState } from 'react';
import { addDoc, collection, onSnapshot, query, serverTimestamp, where } from 'firebase/firestore';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { db } from '@/lib/firebase';
import { BranchMissingCard, BranchPageHeader, useBranchMeta } from './branch-shared';

type BranchDoctor = { id: string; userId?: string; name: string; specialty: string };
type BranchAppointment = {
  id: string;
  patientName: string;
  doctorName: string;
  date: string;
  time: string;
  type: 'in-person' | 'online';
  status: string;
};

export default function BranchAppointments() {
  const { toast } = useToast();
  const { branchId, branchName } = useBranchMeta();
  const [doctors, setDoctors] = useState<BranchDoctor[]>([]);
  const [rows, setRows] = useState<BranchAppointment[]>([]);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    patientName: '',
    doctorId: '',
    date: new Date().toISOString().slice(0, 10),
    time: '',
    type: 'in-person' as 'in-person' | 'online',
    notes: '',
  });

  useEffect(() => {
    if (!branchId) return;
    const q = query(collection(db, 'doctors'), where('branchId', '==', branchId));
    const unsub = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map((d) => {
        const v = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          userId: typeof v.userId === 'string' ? v.userId : undefined,
          name: String(v.name ?? 'Doctor'),
          specialty: String(v.specialty ?? 'General Medicine'),
        };
      });
      setDoctors(data);
      setForm((prev) => ({ ...prev, doctorId: prev.doctorId || data[0]?.id || '' }));
    });
    return () => unsub();
  }, [branchId]);

  useEffect(() => {
    if (!branchId) return;
    const q = query(collection(db, 'appointments'), where('branchId', '==', branchId));
    const unsub = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map((d) => {
        const v = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          patientName: String(v.patientName ?? 'Unknown'),
          doctorName: String(v.doctorName ?? 'Unassigned'),
          date: String(v.date ?? ''),
          time: String(v.time ?? ''),
          type: String(v.type ?? 'in-person').toLowerCase() === 'online' ? 'online' : 'in-person',
          status: String(v.status ?? 'pending'),
        } satisfies BranchAppointment;
      });
      data.sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
      setRows(data);
    });
    return () => unsub();
  }, [branchId]);

  const todayCount = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return rows.filter((r) => r.date === today).length;
  }, [rows]);

  const create = async () => {
    if (!branchId) return;
    if (!form.patientName.trim() || !form.doctorId || !form.date || !form.time) {
      toast({ title: 'Patient, doctor, date and time are required', variant: 'destructive' });
      return;
    }
    const selectedDoctor = doctors.find((d) => d.id === form.doctorId);
    if (!selectedDoctor) {
      toast({ title: 'Doctor not found', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      await addDoc(collection(db, 'appointments'), {
        patientId: `BPT_${Date.now()}`,
        patientName: form.patientName.trim(),
        doctorId: selectedDoctor.userId || selectedDoctor.id,
        doctorName: selectedDoctor.name,
        branchId,
        date: form.date,
        time: form.time,
        type: form.type,
        status: 'pending',
        notes: form.notes.trim(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      toast({ title: 'Appointment created' });
      setForm((prev) => ({ ...prev, patientName: '', time: '', notes: '' }));
    } catch {
      toast({ title: 'Failed to create appointment', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-in-up">
      <BranchPageHeader title="Branch Appointments" branchName={branchName} branchId={branchId} />
      {!branchId ? <BranchMissingCard /> : (
        <>
          <Card className="rounded-2xl border">
            <CardContent className="pt-6 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div><Label>Patient name</Label><Input className="mt-1 rounded-xl" value={form.patientName} onChange={(e) => setForm((p) => ({ ...p, patientName: e.target.value }))} /></div>
                <div>
                  <Label>Doctor</Label>
                  <Select value={form.doctorId} onValueChange={(value) => setForm((p) => ({ ...p, doctorId: value }))}>
                    <SelectTrigger className="mt-1 rounded-xl"><SelectValue placeholder="Select doctor" /></SelectTrigger>
                    <SelectContent>
                      {doctors.map((doctor) => (
                        <SelectItem key={doctor.id} value={doctor.id}>{doctor.name} · {doctor.specialty}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div><Label>Date</Label><Input className="mt-1 rounded-xl" type="date" value={form.date} onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))} /></div>
                <div><Label>Time</Label><Input className="mt-1 rounded-xl" type="time" value={form.time} onChange={(e) => setForm((p) => ({ ...p, time: e.target.value }))} /></div>
                <div>
                  <Label>Type</Label>
                  <Select value={form.type} onValueChange={(value) => setForm((p) => ({ ...p, type: value as 'in-person' | 'online' }))}>
                    <SelectTrigger className="mt-1 rounded-xl"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="in-person">In-person</SelectItem>
                      <SelectItem value="online">Online</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-end"><Button className="w-full rounded-xl" disabled={saving} onClick={() => void create()}>{saving ? 'Creating...' : 'Create'}</Button></div>
              </div>
            </CardContent>
          </Card>
          <Card className="rounded-2xl border">
            <CardContent className="pt-6">
              <p className="mb-3 text-sm text-muted-foreground">Today appointments: {todayCount}</p>
              <div className="rounded-xl border overflow-hidden">
                <Table>
                  <TableHeader><TableRow><TableHead>Patient</TableHead><TableHead>Doctor</TableHead><TableHead>Date/Time</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {rows.length === 0 ? (
                      <TableRow><TableCell colSpan={4} className="py-8 text-center text-muted-foreground">No appointments for this branch</TableCell></TableRow>
                    ) : rows.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell>{row.patientName}</TableCell>
                        <TableCell>{row.doctorName}</TableCell>
                        <TableCell>{row.date} {row.time}</TableCell>
                        <TableCell><Badge variant="outline" className="rounded-full capitalize">{row.status}</Badge></TableCell>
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

