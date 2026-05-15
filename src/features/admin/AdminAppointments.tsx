import { useEffect, useMemo, useState } from 'react';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { StatusBadge } from '@/components/common/StatusBadge';
import { useToast } from '@/hooks/use-toast';
import { db } from '@/lib/firebase';
import { addDoc, collection, doc, onSnapshot, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Plus, Search } from 'lucide-react';
import type { AppointmentStatus, AppointmentType } from '@/types';

type AdminAppointment = {
  id: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  branchId?: string;
  date: string;
  time: string;
  type: AppointmentType;
  status: AppointmentStatus;
  notes?: string;
  createdAt?: string;
  zoomLink?: string;
};

const ALL = 'all';
type AddForm = {
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  branchId: string;
  date: string;
  time: string;
  type: AppointmentType;
  status: AppointmentStatus;
  notes: string;
  zoomLink: string;
};

const DEFAULT_ADD_FORM: AddForm = {
  patientId: '',
  patientName: '',
  doctorId: '',
  doctorName: '',
  branchId: '',
  date: '',
  time: '',
  type: 'in-person',
  status: 'pending',
  notes: '',
  zoomLink: '',
};

const getNextPatientId = (appointments: AdminAppointment[]) => {
  const maxId = appointments.reduce((max, appointment) => {
    const match = appointment.patientId?.match(/^PID_(\d+)$/i);
    if (!match) return max;
    const value = Number(match[1]);
    return Number.isFinite(value) ? Math.max(max, value) : max;
  }, 0);

  return `PID_${String(maxId + 1).padStart(4, '0')}`;
};

const toIso = (value: unknown) => {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof value.toDate === 'function') {
    return (value.toDate() as Date).toISOString();
  }
  return '';
};

const normalizeAppointmentStatus = (status: unknown): AppointmentStatus => {
  const value = String(status ?? 'pending').toLowerCase();
  if (value === 'upcoming') return 'pending';
  if (value === 'pending' || value === 'completed' || value === 'cancelled' || value === 'in-progress') {
    return value;
  }
  return 'pending';
};

const getFirestoreErrorMessage = (error: unknown, fallback: string) => {
  const message = (typeof error === 'object' && error !== null && 'message' in error)
    ? String(error.message)
    : '';
  if (message.includes("Database '(default)' not found")) {
    return 'Firestore is not initialized. Create Firestore Database in Firebase Console.';
  }
  if (message.includes('Missing or insufficient permissions')) {
    return 'Firestore rules are blocking access. Update rules for appointments/branches.';
  }
  return message || fallback;
};

export default function AdminAppointments() {
  const { toast } = useToast();
  const [appointments, setAppointments] = useState<AdminAppointment[]>([]);
  const [branches, setBranches] = useState<Array<{ id: string; name: string }>>([]);
  const [doctors, setDoctors] = useState<Array<{ id: string; name: string; branchId?: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [statusFilter, setStatusFilter] = useState<AppointmentStatus | typeof ALL>(ALL);
  const [branchFilter, setBranchFilter] = useState(ALL);
  const [typeFilter, setTypeFilter] = useState<AppointmentType | typeof ALL>(ALL);
  const [viewTarget, setViewTarget] = useState<AdminAppointment | null>(null);
  const [cancelTarget, setCancelTarget] = useState<AdminAppointment | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [addForm, setAddForm] = useState<AddForm>(DEFAULT_ADD_FORM);

  useEffect(() => {
    setLoading(true);
    const appointmentsRef = collection(db, 'appointments');
    const unsubscribe = onSnapshot(appointmentsRef, (snapshot) => {
      const data = snapshot.docs.map((docItem) => {
        const item = docItem.data() as Record<string, unknown>;
        return {
          id: docItem.id,
          patientId: String(item.patientId ?? ''),
          patientName: String(item.patientName ?? 'Unknown'),
          doctorId: String(item.doctorId ?? ''),
          doctorName: String(item.doctorName ?? 'Unassigned'),
          branchId: typeof item.branchId === 'string' ? item.branchId : undefined,
          date: String(item.date ?? ''),
          time: String(item.time ?? ''),
          type: (String(item.type ?? 'in-person').toLowerCase() === 'online' ? 'online' : 'in-person') as AppointmentType,
          status: normalizeAppointmentStatus(item.status),
          notes: typeof item.notes === 'string' ? item.notes : undefined,
          createdAt: toIso(item.createdAt),
          zoomLink: typeof item.zoomLink === 'string' ? item.zoomLink : undefined,
        } satisfies AdminAppointment;
      });
      setAppointments(data);
      setLoading(false);
    }, (error) => {
      setLoading(false);
      toast({
        title: 'Failed to load appointments',
        description: getFirestoreErrorMessage(error, 'Please verify Firebase setup and try again.'),
        variant: 'destructive',
      });
    });

    return () => unsubscribe();
  }, [toast]);

  useEffect(() => {
    const branchesRef = collection(db, 'branches');
    const unsubscribe = onSnapshot(branchesRef, (snapshot) => {
      const data = snapshot.docs.map((docItem) => {
        const item = docItem.data() as Record<string, unknown>;
        return { id: docItem.id, name: String(item.name ?? '') };
      }).filter((branch) => branch.name);
      setBranches(data);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const doctorsRef = collection(db, 'doctors');
    const unsubscribe = onSnapshot(doctorsRef, (snapshot) => {
      const data = snapshot.docs.map((docItem) => {
        const item = docItem.data() as Record<string, unknown>;
        return {
          id: docItem.id,
          name: String(item.name ?? 'Unknown'),
          branchId: typeof item.branchId === 'string' ? item.branchId : undefined,
        };
      });
      setDoctors(data);
    });
    return () => unsubscribe();
  }, []);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return appointments
      .filter((appointment) => {
        const matchSearch = !query
          || appointment.patientName.toLowerCase().includes(query)
          || appointment.doctorName.toLowerCase().includes(query);
        const matchDate = !selectedDate || appointment.date === selectedDate;
        const matchStatus = statusFilter === ALL || appointment.status === statusFilter;
        const matchBranch = branchFilter === ALL || appointment.branchId === branchFilter;
        const matchType = typeFilter === ALL || appointment.type === typeFilter;
        return matchSearch && matchDate && matchStatus && matchBranch && matchType;
      })
      .sort((a, b) => {
        const aKey = `${a.date} ${a.time}`;
        const bKey = `${b.date} ${b.time}`;
        return bKey.localeCompare(aKey);
      });
  }, [appointments, search, selectedDate, statusFilter, branchFilter, typeFilter]);

  const today = new Date().toISOString().slice(0, 10);
  const summary = useMemo(() => {
    const todays = appointments.filter((appointment) => appointment.date === today);
    return {
      totalToday: todays.length,
      pending: todays.filter((appointment) => appointment.status === 'pending').length,
      completed: todays.filter((appointment) => appointment.status === 'completed').length,
      cancelled: todays.filter((appointment) => appointment.status === 'cancelled').length,
      online: todays.filter((appointment) => appointment.type === 'online').length,
      inPerson: todays.filter((appointment) => appointment.type === 'in-person').length,
    };
  }, [appointments, today]);

  const nextPatientId = useMemo(() => getNextPatientId(appointments), [appointments]);

  const cancelAppointment = async (appointment: AdminAppointment) => {
    if (appointment.status === 'cancelled') return;
    try {
      await updateDoc(doc(db, 'appointments', appointment.id), {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      toast({ title: 'Appointment cancelled successfully' });
    } catch (error) {
      toast({
        title: 'Failed to cancel appointment',
        description: getFirestoreErrorMessage(error, 'Please try again.'),
        variant: 'destructive',
      });
    }
  };

  const openAddForm = () => {
    const firstBranch = branches[0]?.id ?? '';
    setAddForm({
      ...DEFAULT_ADD_FORM,
      patientId: nextPatientId,
      branchId: firstBranch,
      date: new Date().toISOString().slice(0, 10),
    });
    setShowAddForm(true);
  };

  const handleAddAppointment = async () => {
    if (!addForm.patientName.trim() || !addForm.doctorId || !addForm.date || !addForm.time || !addForm.branchId) {
      toast({ title: 'Patient, doctor, date, time and branch are required', variant: 'destructive' });
      return;
    }

    const selectedDoctor = doctors.find((doctor) => doctor.id === addForm.doctorId);
    const doctorName = selectedDoctor?.name ?? addForm.doctorName;
    if (!doctorName) {
      toast({ title: 'Doctor name missing', variant: 'destructive' });
      return;
    }

    try {
      await addDoc(collection(db, 'appointments'), {
        patientId: addForm.patientId || `P-${Date.now()}`,
        patientName: addForm.patientName.trim(),
        doctorId: addForm.doctorId,
        doctorName,
        branchId: addForm.branchId,
        date: addForm.date,
        time: addForm.time,
        type: addForm.type,
        status: addForm.status,
        notes: addForm.notes.trim(),
        zoomLink: addForm.type === 'online' ? addForm.zoomLink.trim() : '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      toast({ title: 'Appointment created successfully' });
      setShowAddForm(false);
      setAddForm(DEFAULT_ADD_FORM);
    } catch (error) {
      toast({
        title: 'Failed to create appointment',
        description: getFirestoreErrorMessage(error, 'Please try again.'),
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="space-y-6 animate-in-up">
      <PageHeader title="Appointment Management" description="View all appointments and resolve scheduling issues">
        <Button className="rounded-xl gap-2" onClick={openAddForm}>
          <Plus className="h-4 w-4" />
          Add Appointment
        </Button>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Card className="rounded-2xl">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Total Today</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold">{summary.totalToday}</p></CardContent>
        </Card>
        <Card className="rounded-2xl">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Pending</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold">{summary.pending}</p></CardContent>
        </Card>
        <Card className="rounded-2xl">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Completed</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold">{summary.completed}</p></CardContent>
        </Card>
        <Card className="rounded-2xl">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Cancelled</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold">{summary.cancelled}</p></CardContent>
        </Card>
        <Card className="rounded-2xl">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Online vs In-person</CardTitle></CardHeader>
          <CardContent><p className="text-lg font-bold">{summary.online} / {summary.inPerson}</p></CardContent>
        </Card>
      </div>

      <div className="grid gap-3 lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by patient or doctor"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="rounded-xl pl-9"
          />
        </div>
        <Input type="date" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} className="rounded-xl" />
        <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as AppointmentStatus | typeof ALL)}>
          <SelectTrigger className="rounded-xl"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All Statuses</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
          </SelectContent>
        </Select>
        <Select value={branchFilter} onValueChange={setBranchFilter}>
          <SelectTrigger className="rounded-xl"><SelectValue placeholder="Branch" /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All Branches</SelectItem>
            {branches.map((branch) => (
              <SelectItem key={branch.id} value={branch.id}>{branch.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <Select value={typeFilter} onValueChange={(value) => setTypeFilter(value as AppointmentType | typeof ALL)}>
          <SelectTrigger className="rounded-xl"><SelectValue placeholder="Type" /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All Types</SelectItem>
            <SelectItem value="online">Online</SelectItem>
            <SelectItem value="in-person">In-person</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" className="rounded-xl" onClick={() => { setSearch(''); setSelectedDate(''); setStatusFilter(ALL); setBranchFilter(ALL); setTypeFilter(ALL); }}>
          Clear Filters
        </Button>
      </div>

      <div className="rounded-2xl border bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Patient</TableHead>
              <TableHead>Doctor</TableHead>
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
                <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">Loading appointments...</TableCell>
              </TableRow>
            )}
            {!loading && filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">No appointments found.</TableCell>
              </TableRow>
            )}
            {!loading && filtered.map((appointment) => (
              <TableRow key={appointment.id}>
                <TableCell className="font-medium">{appointment.patientName}</TableCell>
                <TableCell>{appointment.doctorName}</TableCell>
                <TableCell>{appointment.date}</TableCell>
                <TableCell>{appointment.time}</TableCell>
                <TableCell className="capitalize">{appointment.type}</TableCell>
                <TableCell><StatusBadge status={appointment.status} /></TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="outline" className="rounded-lg" onClick={() => setViewTarget(appointment)}>View</Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-lg"
                      onClick={() => setCancelTarget(appointment)}
                      disabled={appointment.status === 'cancelled' || appointment.status === 'completed'}
                    >
                      Cancel
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={!!viewTarget} onOpenChange={() => setViewTarget(null)}>
        <DialogContent className="rounded-2xl">
          <DialogHeader><DialogTitle>Appointment Details</DialogTitle></DialogHeader>
          <div className="space-y-2 text-sm">
            <p><span className="text-muted-foreground">Patient:</span> {viewTarget?.patientName}</p>
            <p><span className="text-muted-foreground">Doctor:</span> {viewTarget?.doctorName}</p>
            <p><span className="text-muted-foreground">Date:</span> {viewTarget?.date}</p>
            <p><span className="text-muted-foreground">Time:</span> {viewTarget?.time}</p>
            <p><span className="text-muted-foreground">Type:</span> {viewTarget?.type}</p>
            <p><span className="text-muted-foreground">Status:</span> {viewTarget?.status}</p>
            <p><span className="text-muted-foreground">Notes:</span> {viewTarget?.notes || '-'}</p>
            <p><span className="text-muted-foreground">Zoom Link:</span> {viewTarget?.type === 'online' ? (viewTarget?.zoomLink || '-') : 'N/A'}</p>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showAddForm} onOpenChange={setShowAddForm}>
        <DialogContent className="rounded-2xl w-[95vw] max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create Appointment</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <Label>Patient Name</Label>
                <Input
                  value={addForm.patientName}
                  onChange={(event) => setAddForm((prev) => ({ ...prev, patientName: event.target.value }))}
                  className="rounded-xl"
                />
              </div>
              <div>
                <Label>Patient ID (Auto)</Label>
                <Input
                  value={addForm.patientId}
                  className="rounded-xl"
                  readOnly
                />
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <Label>Doctor</Label>
                <Select
                  value={addForm.doctorId}
                  onValueChange={(doctorId) => {
                    const selected = doctors.find((doctor) => doctor.id === doctorId);
                    setAddForm((prev) => ({
                      ...prev,
                      doctorId,
                      doctorName: selected?.name ?? '',
                      branchId: selected?.branchId ?? prev.branchId,
                    }));
                  }}
                >
                  <SelectTrigger className="rounded-xl"><SelectValue placeholder="Select doctor" /></SelectTrigger>
                  <SelectContent>
                    {doctors.map((doctor) => (
                      <SelectItem key={doctor.id} value={doctor.id}>{doctor.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Branch</Label>
                <Select value={addForm.branchId} onValueChange={(value) => setAddForm((prev) => ({ ...prev, branchId: value }))}>
                  <SelectTrigger className="rounded-xl"><SelectValue placeholder="Select branch" /></SelectTrigger>
                  <SelectContent>
                    {branches.map((branch) => (
                      <SelectItem key={branch.id} value={branch.id}>{branch.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <Label>Date</Label>
                <Input type="date" value={addForm.date} onChange={(event) => setAddForm((prev) => ({ ...prev, date: event.target.value }))} className="rounded-xl" />
              </div>
              <div>
                <Label>Time</Label>
                <Input type="time" value={addForm.time} onChange={(event) => setAddForm((prev) => ({ ...prev, time: event.target.value }))} className="rounded-xl" />
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <Label>Type</Label>
                <Select value={addForm.type} onValueChange={(value) => setAddForm((prev) => ({ ...prev, type: value as AppointmentType }))}>
                  <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="online">Online</SelectItem>
                    <SelectItem value="in-person">In-person</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Status</Label>
                <Select value={addForm.status} onValueChange={(value) => setAddForm((prev) => ({ ...prev, status: value as AppointmentStatus }))}>
                  <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                    <SelectItem value="cancelled">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {addForm.type === 'online' && (
              <div>
                <Label>Zoom Link (Optional)</Label>
                <Input value={addForm.zoomLink} onChange={(event) => setAddForm((prev) => ({ ...prev, zoomLink: event.target.value }))} className="rounded-xl" />
              </div>
            )}

            <div>
              <Label>Notes (Optional)</Label>
              <Input value={addForm.notes} onChange={(event) => setAddForm((prev) => ({ ...prev, notes: event.target.value }))} className="rounded-xl" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" className="rounded-xl" onClick={() => setShowAddForm(false)}>Cancel</Button>
            <Button className="rounded-xl" onClick={handleAddAppointment}>Create Appointment</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!cancelTarget}
        onOpenChange={() => setCancelTarget(null)}
        title="Cancel Appointment"
        description={`Are you sure you want to cancel the appointment for ${cancelTarget?.patientName ?? 'this patient'}?`}
        confirmLabel="Cancel Appointment"
        variant="destructive"
        onConfirm={async () => {
          if (!cancelTarget) return;
          await cancelAppointment(cancelTarget);
          setCancelTarget(null);
        }}
      />
    </div>
  );
}
