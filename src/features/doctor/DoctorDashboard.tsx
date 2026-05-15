import { useAuth } from '@/app/providers/AuthProvider';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { getAppointments, getDoctors } from '@/data/mock-data';
import { Calendar, Users, Clock, CheckCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';

export default function DoctorDashboard() {
  const { user } = useAuth();
  const doctor = getDoctors().find(d => d.userId === user?.id);
  const appointments = getAppointments().filter(a => a.doctorId === doctor?.id);
  const today = new Date().toISOString().split('T')[0];
  const todayAppts = appointments.filter(a => a.date === today);
  const pending = appointments.filter(a => a.status === 'upcoming');

  return (
    <div className="space-y-6 animate-in-up">
      <PageHeader title={`Good ${new Date().getHours() < 12 ? 'Morning' : 'Afternoon'}, ${user?.name?.split(' ').slice(0, 2).join(' ')}`} description="Here's your schedule overview" />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Today's Appointments" value={todayAppts.length} icon={Calendar} variant="primary" />
        <StatCard title="Pending" value={pending.length} icon={Clock} variant="warning" />
        <StatCard title="Completed This Week" value={appointments.filter(a => a.status === 'completed').length} icon={CheckCircle} variant="success" />
        <StatCard title="Total Patients" value={new Set(appointments.map(a => a.patientId)).size} icon={Users} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border bg-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold">Today's Schedule</h3>
            <Link to="/doctor/appointments" className="text-xs text-primary hover:underline">View all</Link>
          </div>
          <div className="space-y-3">
            {todayAppts.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">No appointments today</p>
            ) : (
              todayAppts.map(a => (
                <div key={a.id} className="flex items-center justify-between p-3 rounded-xl bg-muted/50">
                  <div>
                    <p className="text-sm font-medium">{a.patientName}</p>
                    <p className="text-xs text-muted-foreground">{a.time} • {a.type}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={a.status} />
                    {a.status === 'upcoming' && (
                      <Link to={`/doctor/consult/${a.id}`}>
                        <Button size="sm" variant="outline" className="rounded-lg text-xs">Start</Button>
                      </Link>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border bg-card p-5">
          <h3 className="font-semibold mb-4">Quick Actions</h3>
          <div className="grid grid-cols-2 gap-3">
            <Link to="/doctor/schedule" className="rounded-xl border p-4 text-center hover-lift">
              <Calendar className="h-6 w-6 mx-auto text-primary mb-2" />
              <p className="text-sm font-medium">Manage Schedule</p>
            </Link>
            <Link to="/doctor/patients" className="rounded-xl border p-4 text-center hover-lift">
              <Users className="h-6 w-6 mx-auto text-primary mb-2" />
              <p className="text-sm font-medium">View Patients</p>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
