import { useEffect, useMemo, useState } from 'react';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Building2, Ambulance, Users, Bed, Calendar, Activity } from 'lucide-react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';

type BranchRow = {
  id: string;
  name: string;
  icuBeds: number;
  icuAvailable: number;
  opdRooms: number;
  opdAvailable: number;
};

type ResourceRow = {
  id: string;
  branchId: string;
  icuTotal: number;
  icuAvailable: number;
  opdTotal: number;
  opdAvailable: number;
};

type EmergencyRow = {
  id: string;
  patientName: string;
  location: string;
  status: string;
  branchId: string;
};

type AppointmentRow = {
  id: string;
  date: string;
  branchId: string;
};

const toNum = (value: unknown) => {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
};

export default function AdminDashboard() {
  const [branches, setBranches] = useState<BranchRow[]>([]);
  const [resources, setResources] = useState<ResourceRow[]>([]);
  const [emergencyRows, setEmergencyRows] = useState<EmergencyRow[]>([]);
  const [usersCount, setUsersCount] = useState(0);
  const [appointments, setAppointments] = useState<AppointmentRow[]>([]);
  const [selectedBranch, setSelectedBranch] = useState('all');

  useEffect(() => {
    const unsubBranches = onSnapshot(collection(db, 'branches'), (snapshot) => {
      const rows = snapshot.docs.map((d) => {
        const v = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          name: String(v.name ?? 'Branch'),
          icuBeds: toNum(v.icuBeds),
          icuAvailable: toNum(v.icuAvailable),
          opdRooms: toNum(v.opdRooms),
          opdAvailable: toNum(v.opdAvailable),
        } satisfies BranchRow;
      });
      rows.sort((a, b) => a.name.localeCompare(b.name));
      setBranches(rows);
    });

    const unsubResources = onSnapshot(collection(db, 'hospitalResources'), (snapshot) => {
      const rows = snapshot.docs.map((d) => {
        const v = d.data() as Record<string, unknown>;
        const branchId = String(v.branchId ?? '').trim() || d.id.replace(/^branch_/, '');
        return {
          id: d.id,
          branchId,
          icuTotal: toNum(v.icuTotal ?? v.icuBeds),
          icuAvailable: toNum(v.icuAvailable),
          opdTotal: toNum(v.opdTotal ?? v.opdRooms),
          opdAvailable: toNum(v.opdAvailable),
        } satisfies ResourceRow;
      });
      setResources(rows);
    });

    const unsubEmergencies = onSnapshot(collection(db, 'emergencyRequests'), (snapshot) => {
      const rows = snapshot.docs.map((d) => {
        const v = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          patientName: String(v.patientName ?? 'Unknown'),
          location: String(v.location ?? 'Unknown'),
          status: String(v.status ?? 'pending').toLowerCase(),
          branchId: String(v.branchId ?? ''),
        } satisfies EmergencyRow;
      });
      rows.sort((a, b) => b.id.localeCompare(a.id));
      setEmergencyRows(rows);
    });

    const unsubUsers = onSnapshot(collection(db, 'users'), (snapshot) => {
      setUsersCount(snapshot.size);
    });

    const unsubAppointments = onSnapshot(collection(db, 'appointments'), (snapshot) => {
      const rows = snapshot.docs.map((d) => {
        const v = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          date: String(v.date ?? ''),
          branchId: String(v.branchId ?? ''),
        } satisfies AppointmentRow;
      });
      setAppointments(rows);
    });

    return () => {
      unsubBranches();
      unsubResources();
      unsubEmergencies();
      unsubUsers();
      unsubAppointments();
    };
  }, []);

  const mergedBranches = useMemo(() => {
    return branches.map((branch) => {
      const resource = resources.find((r) => r.branchId === branch.id);
      if (!resource) return branch;
      return {
        ...branch,
        icuBeds: resource.icuTotal || branch.icuBeds,
        icuAvailable: resource.icuAvailable,
        opdRooms: resource.opdTotal || branch.opdRooms,
        opdAvailable: resource.opdAvailable,
      };
    });
  }, [branches, resources]);

  const filteredBranches = useMemo(
    () => selectedBranch === 'all' ? mergedBranches : mergedBranches.filter((b) => b.id === selectedBranch),
    [mergedBranches, selectedBranch],
  );
  const filteredEmergencies = useMemo(
    () => selectedBranch === 'all' ? emergencyRows : emergencyRows.filter((r) => r.branchId === selectedBranch),
    [emergencyRows, selectedBranch],
  );
  const filteredAppointments = useMemo(
    () => selectedBranch === 'all' ? appointments : appointments.filter((a) => a.branchId === selectedBranch),
    [appointments, selectedBranch],
  );

  const totalICU = filteredBranches.reduce((a, b) => a + b.icuBeds, 0);
  const availICU = filteredBranches.reduce((a, b) => a + b.icuAvailable, 0);
  const totalOPD = filteredBranches.reduce((a, b) => a + b.opdRooms, 0);
  const availOPD = filteredBranches.reduce((a, b) => a + b.opdAvailable, 0);
  const todayIso = new Date().toISOString().split('T')[0];
  const activeEmergencies = filteredEmergencies.filter((r) => !['arrived', 'rejected', 'completed', 'cancelled'].includes(r.status));
  const todayAppointments = filteredAppointments.filter((a) => a.date === todayIso);

  return (
    <div className="space-y-6 animate-in-up">
      <PageHeader title="Admin Dashboard" description="System overview and resource monitoring">
        <Select value={selectedBranch} onValueChange={setSelectedBranch}>
          <SelectTrigger className="w-48 rounded-xl"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Branches</SelectItem>
            {branches.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard title="ICU Beds" value={`${availICU}/${totalICU}`} subtitle="Available" icon={Bed} variant={availICU < 5 ? 'destructive' : 'primary'} />
        <StatCard title="OPD Rooms" value={`${availOPD}/${totalOPD}`} subtitle="Available" icon={Building2} variant="success" />
        <StatCard title="Active Emergencies" value={activeEmergencies.length} icon={Ambulance} variant="warning" />
        <StatCard title="Total Users" value={usersCount} icon={Users} />
        <StatCard title="Today's Appointments" value={todayAppointments.length} icon={Calendar} variant="primary" />
        <StatCard title="Branches" value={filteredBranches.length} icon={Activity} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border bg-card p-5">
          <h3 className="font-semibold mb-4">Resource Overview</h3>
          <div className="space-y-4">
            {filteredBranches.map(b => (
              <div key={b.id} className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="font-medium">{b.name}</span>
                  <span className="text-muted-foreground">{b.icuAvailable} ICU • {b.opdAvailable} OPD free</span>
                </div>
                <div className="flex gap-2">
                  <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                    <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${b.icuBeds > 0 ? ((b.icuBeds - b.icuAvailable) / b.icuBeds) * 100 : 0}%` }} />
                  </div>
                  <span className="text-xs text-muted-foreground w-10">{b.icuBeds > 0 ? Math.round(((b.icuBeds - b.icuAvailable) / b.icuBeds) * 100) : 0}%</span>
                </div>
              </div>
            ))}
            {filteredBranches.length === 0 ? (
              <p className="text-sm text-muted-foreground">No branch resources found.</p>
            ) : null}
          </div>
        </div>

        <div className="rounded-2xl border bg-card p-5">
          <h3 className="font-semibold mb-4">Recent Emergencies</h3>
          <div className="space-y-3">
            {filteredEmergencies.slice(0, 5).map(r => (
              <div key={r.id} className="flex items-center justify-between p-3 rounded-xl bg-muted/50">
                <div>
                  <p className="text-sm font-medium">{r.patientName}</p>
                  <p className="text-xs text-muted-foreground">{r.location}</p>
                </div>
                <span className={`text-xs font-medium capitalize px-2 py-1 rounded-full ${
                  r.status === 'completed' || r.status === 'arrived' ? 'bg-success/10 text-success' :
                  r.status === 'dispatched' ? 'bg-warning/10 text-warning' :
                  'bg-muted text-muted-foreground'
                }`}>{r.status}</span>
              </div>
            ))}
            {filteredEmergencies.length === 0 ? (
              <p className="text-sm text-muted-foreground">No emergency requests found.</p>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
