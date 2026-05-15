import { useEffect, useMemo, useState } from 'react';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { FileDown, Users, Calendar, Activity, Ambulance, Building2 } from 'lucide-react';
import { PDFDownloadLink } from '@react-pdf/renderer';
import { UserActivityReportPdf } from '@/reports/templates/UserActivityReportPdf';
import { AppointmentAnalyticsReportPdf } from '@/reports/templates/AppointmentAnalyticsReportPdf';
import { ResourceUtilizationReportPdf } from '@/reports/templates/ResourceUtilizationReportPdf';
import { EmergencyResponseReportPdf } from '@/reports/templates/EmergencyResponseReportPdf';
import { BranchPerformanceReportPdf } from '@/reports/templates/BranchPerformanceReportPdf';
import type {
  AppointmentAnalyticsReportData,
  BranchPerformanceReportData,
  EmergencyResponseReportData,
  ResourceUtilizationReportData,
  UserActivityReportData,
} from '@/reports/types';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';

const toIso = (value: unknown): string => {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof value.toDate === 'function') {
    return (value.toDate() as Date).toISOString();
  }
  return '';
};

const toNum = (value: unknown): number => {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
};

const percent = (used: number, total: number) => `${total > 0 ? Math.round((used / total) * 100) : 0}%`;

export default function AdminReports() {
  const [users, setUsers] = useState<Record<string, unknown>[]>([]);
  const [appointments, setAppointments] = useState<Record<string, unknown>[]>([]);
  const [resources, setResources] = useState<Record<string, unknown>[]>([]);
  const [emergencies, setEmergencies] = useState<Record<string, unknown>[]>([]);
  const [branches, setBranches] = useState<Array<{ id: string; name: string }>>([]);

  useEffect(() => {
    const unsubUsers = onSnapshot(collection(db, 'users'), (snapshot) => {
      setUsers(snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) })));
    });
    const unsubAppointments = onSnapshot(collection(db, 'appointments'), (snapshot) => {
      setAppointments(snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) })));
    });
    const unsubResources = onSnapshot(collection(db, 'hospitalResources'), (snapshot) => {
      setResources(snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) })));
    });
    const unsubEmergencies = onSnapshot(collection(db, 'emergencyRequests'), (snapshot) => {
      setEmergencies(snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) })));
    });
    const unsubBranches = onSnapshot(collection(db, 'branches'), (snapshot) => {
      setBranches(snapshot.docs.map((d) => ({ id: d.id, name: String((d.data() as Record<string, unknown>).name ?? d.id) })));
    });
    return () => {
      unsubUsers();
      unsubAppointments();
      unsubResources();
      unsubEmergencies();
      unsubBranches();
    };
  }, []);

  const generatedAt = new Date().toLocaleString();
  const userActivityData = useMemo<UserActivityReportData>(() => {
    const now = Date.now();
    const weekAgo = now - 7 * 24 * 60 * 60 * 1000;
    const activeThisWeek = users.filter((u) => {
      const lastLogin = toIso(u.lastLoginAt);
      const updated = toIso(u.updatedAt);
      const source = lastLogin || updated;
      if (!source) return false;
      return new Date(source).getTime() >= weekAgo;
    }).length;
    const newRegistrations = users.filter((u) => {
      const created = toIso(u.createdAt);
      return created ? new Date(created).getTime() >= weekAgo : false;
    }).length;
    const roleCount: Record<string, number> = {};
    users.forEach((u) => {
      const role = String(u.role ?? 'unknown');
      roleCount[role] = (roleCount[role] ?? 0) + 1;
    });
    const rows = Object.entries(roleCount).map(([role, count]) => ({ metric: role, value: count, change: '-' }));
    return {
      reportTitle: 'User Activity Report',
      generatedAt,
      preparedBy: 'Admin',
      summary: [
        { label: 'Total Users', value: users.length },
        { label: 'Active This Week', value: activeThisWeek },
        { label: 'New Registrations (7d)', value: newRegistrations },
        { label: 'Doctors Active', value: roleCount.doctor ?? 0 },
      ],
      columns: [
        { key: 'metric', label: 'Role' },
        { key: 'value', label: 'Count' },
        { key: 'change', label: 'Trend' },
      ],
      rows: rows.length > 0 ? rows : [{ metric: 'No data', value: 0, change: '-' }],
      insights: [
        { title: 'Live Role Distribution', description: 'Role mix is generated directly from the users collection.' },
        { title: 'Weekly Activity', description: 'Active users are estimated using last login or recent account updates.' },
      ],
    };
  }, [generatedAt, users]);

  const appointmentAnalyticsData = useMemo<AppointmentAnalyticsReportData>(() => {
    const total = appointments.length;
    const completed = appointments.filter((a) => String(a.status ?? '').toLowerCase() === 'completed').length;
    const cancelled = appointments.filter((a) => String(a.status ?? '').toLowerCase() === 'cancelled').length;
    const byWeek = [0, 0, 0, 0].map((_, i) => {
      const start = new Date();
      start.setDate(start.getDate() - (28 - i * 7));
      const end = new Date(start);
      end.setDate(start.getDate() + 7);
      const weekRows = appointments.filter((a) => {
        const d = String(a.date ?? '');
        if (!d) return false;
        const at = new Date(`${d}T00:00:00`);
        return at >= start && at < end;
      });
      return {
        period: `Week ${i + 1}`,
        booked: weekRows.length,
        completed: weekRows.filter((w) => String(w.status ?? '').toLowerCase() === 'completed').length,
        cancelled: weekRows.filter((w) => String(w.status ?? '').toLowerCase() === 'cancelled').length,
      };
    });
    return {
      reportTitle: 'Appointment Analytics Report',
      generatedAt,
      preparedBy: 'Admin',
      summary: [
        { label: 'Total Appointments', value: total },
        { label: 'Completed', value: completed },
        { label: 'Cancelled', value: cancelled },
        { label: 'Avg. Daily Bookings', value: total > 0 ? Math.max(1, Math.round(total / 30)) : 0 },
      ],
      columns: [
        { key: 'period', label: 'Period' },
        { key: 'booked', label: 'Booked' },
        { key: 'completed', label: 'Completed' },
        { key: 'cancelled', label: 'Cancelled' },
      ],
      rows: byWeek,
      insights: [
        { title: 'Live Booking Trend', description: 'Weekly rows are calculated from appointment dates in Firestore.' },
        { title: 'Cancellation Monitoring', description: 'Cancellation values update automatically from appointment statuses.' },
      ],
    };
  }, [appointments, generatedAt]);

  const resourceUtilizationData = useMemo<ResourceUtilizationReportData>(() => {
    const sum = resources.reduce((acc, r) => {
      acc.icuTotal += toNum(r.icuTotal);
      acc.icuAvailable += toNum(r.icuAvailable);
      acc.opdTotal += toNum(r.opdTotal);
      acc.opdAvailable += toNum(r.opdAvailable);
      acc.ambTotal += toNum(r.ambulancesTotal);
      acc.ambAvailable += toNum(r.ambulancesAvailable);
      return acc;
    }, { icuTotal: 0, icuAvailable: 0, opdTotal: 0, opdAvailable: 0, ambTotal: 0, ambAvailable: 0 });
    const rows = [
      { resource: 'ICU Beds', total: sum.icuTotal, available: sum.icuAvailable, utilization: percent(sum.icuTotal - sum.icuAvailable, sum.icuTotal) },
      { resource: 'OPD Capacity', total: sum.opdTotal, available: sum.opdAvailable, utilization: percent(sum.opdTotal - sum.opdAvailable, sum.opdTotal) },
      { resource: 'Ambulances', total: sum.ambTotal, available: sum.ambAvailable, utilization: percent(sum.ambTotal - sum.ambAvailable, sum.ambTotal) },
    ];
    return {
      reportTitle: 'Resource Utilization Report',
      generatedAt,
      preparedBy: 'Admin',
      summary: [
        { label: 'Average ICU Utilization', value: rows[0].utilization },
        { label: 'Average OPD Utilization', value: rows[1].utilization },
        { label: 'Ambulance Utilization', value: rows[2].utilization },
        { label: 'Resource Docs', value: resources.length },
      ],
      columns: [
        { key: 'resource', label: 'Resource' },
        { key: 'total', label: 'Total' },
        { key: 'available', label: 'Available' },
        { key: 'utilization', label: 'Utilization' },
      ],
      rows,
      insights: [
        { title: 'Branch Aggregation', description: 'Totals are combined from every hospitalResources document.' },
        { title: 'Capacity Snapshot', description: 'Utilization percentages refresh live as resource values change.' },
      ],
    };
  }, [generatedAt, resources]);

  const emergencyResponseData = useMemo<EmergencyResponseReportData>(() => {
    const branchNameById = Object.fromEntries(branches.map((b) => [b.id, b.name]));
    const grouped: Record<string, { requests: number }> = {};
    emergencies.forEach((e) => {
      const bid = String(e.branchId ?? '');
      const label = branchNameById[bid] || String(e.branchName ?? 'Unassigned');
      grouped[label] = grouped[label] || { requests: 0 };
      grouped[label].requests += 1;
    });
    const rows = Object.entries(grouped).map(([branch, v]) => ({
      branch,
      requests: v.requests,
      avgDispatch: '-',
      avgArrival: '-',
    }));
    return {
      reportTitle: 'Emergency Response Report',
      generatedAt,
      preparedBy: 'Admin',
      summary: [
        { label: 'Total Emergency Requests', value: emergencies.length },
        { label: 'Completed Responses', value: emergencies.filter((e) => String(e.status ?? '').toLowerCase() === 'completed').length },
        { label: 'Average Dispatch Time', value: '-' },
        { label: 'Average Arrival Time', value: '-' },
      ],
      columns: [
        { key: 'branch', label: 'Branch' },
        { key: 'requests', label: 'Requests' },
        { key: 'avgDispatch', label: 'Avg Dispatch' },
        { key: 'avgArrival', label: 'Avg Arrival' },
      ],
      rows: rows.length > 0 ? rows : [{ branch: 'No data', requests: 0, avgDispatch: '-', avgArrival: '-' }],
      insights: [
        { title: 'Live Emergency Volume', description: 'Request counts are grouped by branch directly from emergencyRequests.' },
        { title: 'Timing Fields Pending', description: 'Add dispatch/arrival timestamp fields to compute precise response durations.' },
      ],
    };
  }, [branches, emergencies, generatedAt]);

  const branchPerformanceData = useMemo<BranchPerformanceReportData>(() => {
    const rows = branches.map((branch) => {
      const branchAppointments = appointments.filter((a) => String(a.branchId ?? '') === branch.id).length;
      const resourceDoc = resources.find((r) => String(r.branchId ?? '').trim() === branch.id || String(r.id ?? '') === `branch_${branch.id}`);
      const icuTotal = toNum(resourceDoc?.icuTotal);
      const icuAvailable = toNum(resourceDoc?.icuAvailable);
      const opdTotal = toNum(resourceDoc?.opdTotal);
      const opdAvailable = toNum(resourceDoc?.opdAvailable);
      const total = icuTotal + opdTotal;
      const used = (icuTotal - icuAvailable) + (opdTotal - opdAvailable);
      return {
        branch: branch.name,
        satisfaction: '-',
        appointments: branchAppointments,
        resourceAvailability: total > 0 ? `${Math.max(0, Math.round(((total - used) / total) * 100))}%` : '-',
      };
    });
    const top = rows.slice().sort((a, b) => Number(b.appointments) - Number(a.appointments))[0];
    return {
      reportTitle: 'Branch Performance Report',
      generatedAt,
      preparedBy: 'Admin',
      summary: [
        { label: 'Total Branches', value: branches.length },
        { label: 'Top Performing Branch', value: top?.branch ?? '-' },
        { label: 'Avg Patient Satisfaction', value: '-' },
        { label: 'Overall Service Availability', value: rows.length > 0 ? rows[0].resourceAvailability : '-' },
      ],
      columns: [
        { key: 'branch', label: 'Branch' },
        { key: 'satisfaction', label: 'Satisfaction' },
        { key: 'appointments', label: 'Appointments' },
        { key: 'resourceAvailability', label: 'Resource Availability' },
      ],
      rows: rows.length > 0 ? rows : [{ branch: 'No data', satisfaction: '-', appointments: 0, resourceAvailability: '-' }],
      insights: [
        { title: 'Appointment Throughput', description: 'Branch ranking is based on real appointment volume in Firestore.' },
        { title: 'Availability Indicator', description: 'Resource availability is estimated from ICU and OPD totals per branch.' },
      ],
    };
  }, [appointments, branches, generatedAt, resources]);

  const reports = [
    {
      title: 'User Activity Report',
      description: 'Login patterns, role distribution, and user growth',
      icon: Users,
      color: 'bg-primary/10 text-primary',
      buttonLabel: 'Export User Activity PDF',
      filename: 'user-activity-report.pdf',
      document: <UserActivityReportPdf data={userActivityData} />,
    },
    {
      title: 'Appointment Analytics',
      description: 'Booking trends, cancellation rates, and peak hours',
      icon: Calendar,
      color: 'bg-info/10 text-info',
      buttonLabel: 'Export Appointment Analytics PDF',
      filename: 'appointment-analytics-report.pdf',
      document: <AppointmentAnalyticsReportPdf data={appointmentAnalyticsData} />,
    },
    {
      title: 'Resource Utilization',
      description: 'ICU/OPD occupancy rates across branches',
      icon: Activity,
      color: 'bg-success/10 text-success',
      buttonLabel: 'Export Resource Utilization PDF',
      filename: 'resource-utilization-report.pdf',
      document: <ResourceUtilizationReportPdf data={resourceUtilizationData} />,
    },
    {
      title: 'Emergency Response',
      description: 'Average response times and request volumes',
      icon: Ambulance,
      color: 'bg-warning/10 text-warning',
      buttonLabel: 'Export Emergency Response PDF',
      filename: 'emergency-response-report.pdf',
      document: <EmergencyResponseReportPdf data={emergencyResponseData} />,
    },
    {
      title: 'Branch Performance',
      description: 'Comparative metrics across all hospital branches',
      icon: Building2,
      color: 'bg-accent text-accent-foreground',
      buttonLabel: 'Export Branch Performance PDF',
      filename: 'branch-performance-report.pdf',
      document: <BranchPerformanceReportPdf data={branchPerformanceData} />,
    },
  ];

  return (
    <div className="space-y-6 animate-in-up">
      <PageHeader title="Reports" description="Generate and export system reports" />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {reports.map(r => (
          <div key={r.title} className="rounded-2xl border bg-card p-5 hover-lift">
            <div className={`rounded-xl p-3 w-fit mb-3 ${r.color}`}>
              <r.icon className="h-5 w-5" />
            </div>
            <h3 className="font-semibold mb-1">{r.title}</h3>
            <p className="text-sm text-muted-foreground mb-4">{r.description}</p>
            <PDFDownloadLink document={r.document} fileName={r.filename}>
              {({ loading }) => (
                <Button variant="outline" size="sm" className="rounded-xl gap-2" disabled={loading}>
                  <FileDown className="h-3.5 w-3.5" />
                  {loading ? 'Preparing PDF...' : r.buttonLabel}
                </Button>
              )}
            </PDFDownloadLink>
          </div>
        ))}
      </div>
    </div>
  );
}
