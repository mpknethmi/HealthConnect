import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/app/providers/AuthProvider';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Search, CheckCircle, Video } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Link } from 'react-router-dom';
import { db } from '@/lib/firebase';
import { collection, doc, limit, onSnapshot, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';

type AppointmentRow = {
  id: string;
  patientName: string;
  patientId: string;
  date: string;
  time: string;
  type: 'online' | 'in-person';
  status: 'pending' | 'in-progress' | 'completed' | 'cancelled';
  doctorId: string;
};

type DoctorLink = {
  id: string;
  userId?: string;
};

const normalizeStatus = (value: unknown): AppointmentRow['status'] => {
  const s = String(value ?? 'pending').toLowerCase();
  if (s === 'upcoming') return 'pending';
  if (s === 'pending' || s === 'in-progress' || s === 'completed' || s === 'cancelled') return s;
  return 'pending';
};

export default function DoctorAppointments() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [doctorLink, setDoctorLink] = useState<DoctorLink | null>(null);
  const [appointments, setAppointments] = useState<AppointmentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    if (!user) return;
    const doctorsRef = collection(db, 'doctors');
    const qByUserId = query(doctorsRef, where('userId', '==', user.id), limit(1));
    const qByEmail = query(doctorsRef, where('email', '==', user.email), limit(1));

    let fallbackUnsub: (() => void) | null = null;
    const primaryUnsub = onSnapshot(qByUserId, (snapshot) => {
      if (!snapshot.empty) {
        const d = snapshot.docs[0];
        const data = d.data() as Record<string, unknown>;
        setDoctorLink({ id: d.id, userId: typeof data.userId === 'string' ? data.userId : undefined });
        return;
      }
      if (!fallbackUnsub) {
        fallbackUnsub = onSnapshot(qByEmail, (fallbackSnap) => {
          if (fallbackSnap.empty) {
            setDoctorLink(null);
            return;
          }
          const d = fallbackSnap.docs[0];
          const data = d.data() as Record<string, unknown>;
          setDoctorLink({ id: d.id, userId: typeof data.userId === 'string' ? data.userId : undefined });
        });
      }
    });

    return () => {
      primaryUnsub();
      if (fallbackUnsub) fallbackUnsub();
    };
  }, [user]);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    const appointmentsRef = collection(db, 'appointments');
    const unsub = onSnapshot(appointmentsRef, (snapshot) => {
      const rows = snapshot.docs.map((d) => {
        const item = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          patientName: String(item.patientName ?? 'Unknown'),
          patientId: String(item.patientId ?? ''),
          date: String(item.date ?? ''),
          time: String(item.time ?? ''),
          type: String(item.type ?? 'in-person').toLowerCase() === 'online' ? 'online' : 'in-person',
          status: normalizeStatus(item.status),
          doctorId: String(item.doctorId ?? ''),
        } satisfies AppointmentRow;
      });
      const doctorIds = new Set<string>([user.id]);
      if (doctorLink?.id) doctorIds.add(doctorLink.id);
      if (doctorLink?.userId) doctorIds.add(doctorLink.userId);
      const mine = rows
        .filter((row) => doctorIds.has(row.doctorId))
        .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
      setAppointments(mine);
      setLoading(false);
    }, () => {
      setLoading(false);
      setAppointments([]);
    });
    return () => unsub();
  }, [user, doctorLink]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return appointments.filter((a) => {
      const matchSearch = !q || a.patientName.toLowerCase().includes(q);
      const matchStatus = statusFilter === 'all' || a.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [appointments, search, statusFilter]);

  const markComplete = (id: string) => {
    void (async () => {
      try {
        await updateDoc(doc(db, 'appointments', id), {
          status: 'completed',
          updatedAt: serverTimestamp(),
        });
        toast({ title: 'Appointment marked as complete' });
      } catch {
        toast({ title: 'Failed to update appointment', variant: 'destructive' });
      }
    })();
  };

  return (
    <div className="space-y-6 animate-in-up">
      <PageHeader title="Appointments" description="Manage your patient appointments" />

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search patients..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 rounded-xl" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-40 rounded-xl"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="in-progress">In Progress</SelectItem>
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
              <TableHead>Date</TableHead>
              <TableHead>Time</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && (
              <TableRow>
                <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">Loading appointments...</TableCell>
              </TableRow>
            )}
            {!loading && filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">No appointments found.</TableCell>
              </TableRow>
            )}
            {filtered.map(a => (
              <TableRow key={a.id}>
                <TableCell className="font-medium">{a.patientName}</TableCell>
                <TableCell>{a.date}</TableCell>
                <TableCell>{a.time}</TableCell>
                <TableCell className="capitalize">{a.type}</TableCell>
                <TableCell><StatusBadge status={a.status} /></TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    {(a.status === 'pending' || a.status === 'in-progress') && (
                      <>
                        <Link to={`/doctor/consult/${a.id}`}>
                          <Button size="sm" variant="outline" className="rounded-lg text-xs gap-1"><Video className="h-3 w-3" />Consult</Button>
                        </Link>
                        <Button size="sm" variant="ghost" className="rounded-lg text-xs gap-1" onClick={() => markComplete(a.id)}>
                          <CheckCircle className="h-3 w-3" />Done
                        </Button>
                      </>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
