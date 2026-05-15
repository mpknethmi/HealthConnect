import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/app/providers/AuthProvider';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/EmptyState';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, Users, FileText, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { db } from '@/lib/firebase';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';

type DoctorLink = { id: string; userId?: string };
type AppointmentRow = { id: string; patientId: string; patientName: string; doctorId: string };
type UserRow = { id: string; name: string; email: string; role: string };

export default function DoctorPatients() {
  const { user } = useAuth();
  const [doctorLink, setDoctorLink] = useState<DoctorLink | null>(null);
  const [appointments, setAppointments] = useState<AppointmentRow[]>([]);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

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
    const unsub = onSnapshot(collection(db, 'appointments'), (snapshot) => {
      const rows = snapshot.docs.map((d) => {
        const item = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          patientId: String(item.patientId ?? ''),
          patientName: String(item.patientName ?? 'Unknown'),
          doctorId: String(item.doctorId ?? ''),
        } satisfies AppointmentRow;
      });
      const doctorIds = new Set<string>([user.id]);
      if (doctorLink?.id) doctorIds.add(doctorLink.id);
      if (doctorLink?.userId) doctorIds.add(doctorLink.userId);
      setAppointments(rows.filter((row) => doctorIds.has(row.doctorId)));
      setLoading(false);
    }, () => {
      setAppointments([]);
      setLoading(false);
    });
    return () => unsub();
  }, [user, doctorLink]);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'users'), (snapshot) => {
      const rows = snapshot.docs.map((d) => {
        const item = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          name: String(item.name ?? 'Unknown'),
          email: String(item.email ?? ''),
          role: String(item.role ?? ''),
        } satisfies UserRow;
      });
      setUsers(rows);
    });
    return () => unsub();
  }, []);

  const patients = useMemo(() => {
    const patientMap = new Map<string, { id: string; name: string; email: string; role: string; visits: number }>();
    for (const appt of appointments) {
      const existing = patientMap.get(appt.patientId);
      if (existing) {
        existing.visits += 1;
        continue;
      }
      const matched = users.find((u) => u.id === appt.patientId);
      patientMap.set(appt.patientId, {
        id: appt.patientId,
        name: matched?.name || appt.patientName || 'Unknown',
        email: matched?.email || '',
        role: matched?.role || 'patient',
        visits: 1,
      });
    }
    return Array.from(patientMap.values());
  }, [appointments, users]);

  const filtered = useMemo(
    () => patients.filter((p) => p.name.toLowerCase().includes(search.toLowerCase())),
    [patients, search],
  );

  return (
    <div className="space-y-6 animate-in-up">
      <PageHeader title="My Patients" description="View and manage your patient list" />

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input placeholder="Search patients..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 rounded-xl" />
      </div>

      {loading ? (
        <div className="rounded-2xl border bg-card p-6 text-sm text-muted-foreground">Loading patients...</div>
      ) : filtered.length === 0 ? (
        <EmptyState title="No patients found" icon={Users} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map(p => {
            return (
              <div key={p.id} className="rounded-2xl border bg-card p-5 hover-lift">
                <div className="flex items-center gap-3 mb-3">
                  <div className="rounded-full bg-primary/10 text-primary font-bold h-10 w-10 flex items-center justify-center text-sm">
                    {p.name.split(' ').map(n => n[0]).join('')}
                  </div>
                  <div>
                    <p className="font-semibold text-sm">{p.name}</p>
                    <p className="text-xs text-muted-foreground capitalize">{p.role}</p>
                  </div>
                </div>
                <div className="text-xs text-muted-foreground space-y-1 mb-4">
                  <p>{p.email || '-'}</p>
                  <p>{p.visits} visits</p>
                </div>
                <div className="flex gap-2">
                  <Link to={`/doctor/patients/${p.id}/ehr`} className="flex-1">
                    <Button variant="outline" size="sm" className="w-full rounded-xl gap-1"><FileText className="h-3 w-3" />Records</Button>
                  </Link>
                  <Link to={`/doctor/patients/${p.id}/ehr/new`}>
                    <Button size="sm" className="rounded-xl gap-1"><Plus className="h-3 w-3" />Add</Button>
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
