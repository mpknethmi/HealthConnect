import { useAuth } from '@/app/providers/AuthProvider';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { useEffect, useMemo, useState } from 'react';
import { Calendar, FileText, Clock, Activity, Ambulance } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';

type AppointmentRow = {
  id: string;
  doctorName: string;
  specialization: string;
  date: string;
  time: string;
  status: 'upcoming' | 'in-progress' | 'completed' | 'cancelled' | 'pending';
};

type RecordRow = {
  id: string;
  doctorName: string;
  date: string;
  type: 'prescription' | 'lab-report' | 'visit-summary';
};

const normalizeAppointmentStatus = (value: unknown): AppointmentRow['status'] => {
  const status = String(value ?? 'pending').toLowerCase();
  if (status === 'upcoming' || status === 'pending' || status === 'in-progress' || status === 'completed' || status === 'cancelled') {
    return status;
  }
  return 'pending';
};

export default function PatientDashboard() {
  const { user } = useAuth();
  const [appointments, setAppointments] = useState<AppointmentRow[]>([]);
  const [records, setRecords] = useState<RecordRow[]>([]);

  useEffect(() => {
    if (!user?.id) return;
    const q = query(collection(db, 'appointments'), where('patientId', '==', user.id));
    const unsub = onSnapshot(q, (snapshot) => {
      const rows = snapshot.docs.map((d) => {
        const v = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          doctorName: String(v.doctorName ?? 'Doctor'),
          specialization: String(v.specialization ?? 'General'),
          date: String(v.date ?? ''),
          time: String(v.time ?? ''),
          status: normalizeAppointmentStatus(v.status),
        } satisfies AppointmentRow;
      });
      rows.sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
      setAppointments(rows);
    }, () => setAppointments([]));
    return () => unsub();
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id) return;
    const q = query(collection(db, 'ehrRecords'), where('patientId', '==', user.id));
    const unsub = onSnapshot(q, (snapshot) => {
      const rows = snapshot.docs.map((d) => {
        const v = d.data() as Record<string, unknown>;
        const t = String(v.type ?? 'visit-summary');
        return {
          id: d.id,
          doctorName: String(v.doctorName ?? 'Doctor'),
          date: String(v.date ?? ''),
          type: (t === 'prescription' || t === 'lab-report' || t === 'visit-summary' ? t : 'visit-summary'),
        } satisfies RecordRow;
      }).sort((a, b) => b.date.localeCompare(a.date));
      setRecords(rows);
    }, () => setRecords([]));
    return () => unsub();
  }, [user?.id]);

  const upcoming = useMemo(
    () => appointments.filter((a) => a.status === 'upcoming' || a.status === 'pending' || a.status === 'in-progress'),
    [appointments],
  );
  const completedVisits = useMemo(() => appointments.filter((a) => a.status === 'completed'), [appointments]);
  const latestRecord = records[0];
  const lastVisit = completedVisits.slice().sort((a, b) => (a.date < b.date ? 1 : -1))[0];

  return (
    <div className="space-y-6 animate-in-up">
      <PageHeader title={`Welcome, ${user?.name?.split(' ')[0]}`} description="Here's your health overview">
        <Link to="/patient/emergency">
          <Button variant="destructive" className="rounded-xl gap-2">
            <Ambulance className="h-4 w-4" /> Emergency
          </Button>
        </Link>
        <Link to="/patient/appointments/book">
          <Button className="rounded-xl gap-2"><Calendar className="h-4 w-4" /> Book Appointment</Button>
        </Link>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Upcoming Appointments" value={upcoming.length} icon={Calendar} variant="primary" />
        <StatCard title="Total Visits" value={completedVisits.length} icon={Activity} />
        <StatCard title="Health Records" value={records.length} icon={FileText} variant="success" />
        <StatCard title="Next Appointment" value={upcoming[0]?.date || 'None'} subtitle={upcoming[0]?.doctorName} icon={Clock} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border bg-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold">Health Summary</h3>
            <Link to="/patient/ehr" className="text-xs text-primary hover:underline">Open EHR</Link>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="rounded-xl bg-muted/50 p-3">
              <p className="text-xs text-muted-foreground">Last Visit</p>
              <p className="text-sm font-medium mt-1">{lastVisit ? `${lastVisit.date} (${lastVisit.doctorName})` : 'No completed visits yet'}</p>
            </div>
            <div className="rounded-xl bg-muted/50 p-3">
              <p className="text-xs text-muted-foreground">Latest Record</p>
              <p className="text-sm font-medium mt-1 capitalize">{latestRecord ? latestRecord.type.replace('-', ' ') : 'No records yet'}</p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border bg-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold">Upcoming Appointments</h3>
            <Link to="/patient/appointments" className="text-xs text-primary hover:underline">View all</Link>
          </div>
          <div className="space-y-3">
            {upcoming.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">No upcoming appointments</p>
            ) : (
              upcoming.slice(0, 3).map(a => (
                <div key={a.id} className="flex items-center justify-between p-3 rounded-xl bg-muted/50">
                  <div>
                    <p className="text-sm font-medium">{a.doctorName}</p>
                    <p className="text-xs text-muted-foreground">{a.specialization} • {a.date} at {a.time}</p>
                  </div>
                  <StatusBadge status={a.status} />
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border bg-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold">Recent Activity</h3>
            <Link to="/patient/ehr" className="text-xs text-primary hover:underline">View records</Link>
          </div>
          <div className="space-y-3">
            {records.slice(0, 4).map(r => (
              <div key={r.id} className="flex items-center gap-3 p-3 rounded-xl bg-muted/50">
                <div className="rounded-lg bg-primary/10 p-2">
                  <FileText className="h-4 w-4 text-primary" />
                </div>
                <div>
                  <p className="text-sm font-medium capitalize">{r.type.replace('-', ' ')}</p>
                  <p className="text-xs text-muted-foreground">{r.doctorName} • {r.date}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
