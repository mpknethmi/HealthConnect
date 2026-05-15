import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/app/providers/AuthProvider';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/common/EmptyState';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Calendar, Plus, Video, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useToast } from '@/hooks/use-toast';
import type { Appointment } from '@/types';
import { collection, doc, onSnapshot, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';

const normalizeStatus = (value: unknown): Appointment['status'] => {
  const status = String(value ?? 'pending').toLowerCase();
  if (status === 'pending' || status === 'upcoming' || status === 'in-progress' || status === 'completed' || status === 'cancelled') {
    return status;
  }
  return 'pending';
};

export default function PatientAppointments() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);

  useEffect(() => {
    if (!user?.id) return;
    const q = query(collection(db, 'appointments'), where('patientId', '==', user.id));
    const unsub = onSnapshot(q, (snapshot) => {
      const rows = snapshot.docs.map((d) => {
        const item = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          patientId: String(item.patientId ?? ''),
          patientName: String(item.patientName ?? ''),
          doctorId: String(item.doctorId ?? ''),
          doctorName: String(item.doctorName ?? 'Doctor'),
          specialization: String(item.specialization ?? 'General'),
          date: String(item.date ?? ''),
          time: String(item.time ?? ''),
          status: normalizeStatus(item.status),
          type: String(item.type ?? 'in-person').toLowerCase() === 'online' ? 'online' : 'in-person',
          notes: typeof item.notes === 'string' ? item.notes : undefined,
          createdAt: String(item.createdAt ?? ''),
        } satisfies Appointment;
      });
      rows.sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
      setAppointments(rows);
    }, () => setAppointments([]));
    return () => unsub();
  }, [user?.id]);

  const upcoming = useMemo(
    () => appointments.filter((a) => a.status === 'upcoming' || a.status === 'pending' || a.status === 'in-progress'),
    [appointments],
  );
  const past = useMemo(() => appointments.filter((a) => a.status === 'completed' || a.status === 'cancelled'), [appointments]);

  const handleCancel = async () => {
    if (!cancelTarget) return;
    try {
      await updateDoc(doc(db, 'appointments', cancelTarget.id), {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      setCancelTarget(null);
      toast({ title: 'Appointment cancelled' });
    } catch {
      toast({ title: 'Failed to cancel appointment', variant: 'destructive' });
    }
  };

  const renderCard = (a: Appointment) => (
    <div key={a.id} className="rounded-2xl border bg-card p-4 hover-lift">
      <div className="flex items-start justify-between mb-3">
        <div>
          <p className="font-semibold">{a.doctorName}</p>
          <p className="text-sm text-muted-foreground">{a.specialization}</p>
        </div>
        <StatusBadge status={a.status} />
      </div>
      <div className="flex items-center gap-4 text-sm text-muted-foreground mb-3">
        <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" /> {a.date}</span>
        <span>{a.time}</span>
        <span className="flex items-center gap-1">
          {a.type === 'online' ? <Video className="h-3.5 w-3.5" /> : <MapPin className="h-3.5 w-3.5" />}
          {a.type}
        </span>
      </div>
      {(a.status === 'upcoming' || a.status === 'pending') && (
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setCancelTarget(a)}>Cancel</Button>
          <Button variant="outline" size="sm" className="rounded-xl" onClick={() => toast({ title: 'Rescheduling is coming soon!' })}>Reschedule</Button>
        </div>
      )}
      {a.notes && <p className="text-xs text-muted-foreground mt-2 italic">{a.notes}</p>}
    </div>
  );

  return (
    <div className="space-y-6 animate-in-up">
      <PageHeader title="My Appointments" description="Manage your scheduled appointments">
        <Link to="/patient/appointments/book">
          <Button className="rounded-xl gap-2"><Plus className="h-4 w-4" /> Book New</Button>
        </Link>
      </PageHeader>

      <Tabs defaultValue="upcoming">
        <TabsList className="rounded-xl">
          <TabsTrigger value="upcoming" className="rounded-lg">Upcoming ({upcoming.length})</TabsTrigger>
          <TabsTrigger value="past" className="rounded-lg">Past ({past.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="upcoming" className="mt-4">
          {upcoming.length === 0 ? (
            <EmptyState title="No upcoming appointments" description="Book an appointment to get started" icon={Calendar}>
              <Link to="/patient/appointments/book"><Button className="rounded-xl">Book Appointment</Button></Link>
            </EmptyState>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">{upcoming.map(renderCard)}</div>
          )}
        </TabsContent>
        <TabsContent value="past" className="mt-4">
          {past.length === 0 ? (
            <EmptyState title="No past appointments" icon={Calendar} />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">{past.map(renderCard)}</div>
          )}
        </TabsContent>
      </Tabs>

      <ConfirmDialog
        open={!!cancelTarget}
        onOpenChange={() => setCancelTarget(null)}
        title="Cancel Appointment"
        description={`Cancel your appointment with ${cancelTarget?.doctorName} on ${cancelTarget?.date}?`}
        confirmLabel="Yes, Cancel"
        variant="destructive"
        onConfirm={handleCancel}
      />
    </div>
  );
}
