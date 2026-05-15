import { useEffect, useMemo, useState } from 'react';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { db } from '@/lib/firebase';
import { addDoc, collection, doc, getDocs, limit, onSnapshot, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { Eye, Pencil, Plus } from 'lucide-react';

type DoctorStatus = 'active' | 'inactive';
type AvailabilityStatus = 'available' | 'unavailable';
type ConsultationType = 'online' | 'in-person';
type Weekday = 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday';

type TimeSlot = { start: string; end: string };

type DoctorRecord = {
  id: string;
  userId?: string;
  name: string;
  email: string;
  accountPassword?: string;
  phone: string;
  specialty: string;
  qualification: string;
  branchId: string;
  branchName: string;
  consultationTypes: ConsultationType[];
  availableDays: Weekday[];
  timeSlots: TimeSlot[];
  breakStart?: string;
  breakEnd?: string;
  unavailableDates?: string[];
  maxPatientsPerDay: number;
  status: DoctorStatus;
  availabilityStatus: AvailabilityStatus;
  createdAt?: string;
  updatedAt?: string;
};

type DoctorForm = Omit<DoctorRecord, 'id' | 'createdAt' | 'updatedAt'>;

const ALL = 'all';
const WEEKDAYS: Weekday[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const SPECIALTIES = ['Cardiology', 'Neurology', 'Orthopedics', 'Pediatrics', 'Dermatology', 'General Medicine', 'Emergency Medicine'];

const DEFAULT_FORM: DoctorForm = {
  userId: '',
  name: '',
  email: '',
  accountPassword: '',
  phone: '',
  specialty: 'General Medicine',
  qualification: '',
  branchId: '',
  branchName: '',
  consultationTypes: ['in-person'],
  availableDays: ['Monday', 'Wednesday', 'Friday'],
  timeSlots: [{ start: '09:00', end: '12:00' }, { start: '14:00', end: '17:00' }],
  breakStart: '12:00',
  breakEnd: '14:00',
  unavailableDates: [],
  maxPatientsPerDay: 20,
  status: 'active',
  availabilityStatus: 'available',
};

const toIso = (value: unknown) => {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof value.toDate === 'function') {
    return (value.toDate() as Date).toISOString();
  }
  return '';
};

const isValidEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const isValidPhone = (value: string) => /^[0-9]{10}$/.test(value);
const normalizeEmail = (value: string) => value.trim().toLowerCase();

const getFirestoreErrorMessage = (error: unknown, fallback: string) => {
  const message = (typeof error === 'object' && error !== null && 'message' in error)
    ? String(error.message)
    : '';
  if (message.includes('Missing or insufficient permissions')) {
    return 'Firestore rules are blocking doctors/appointments collections.';
  }
  if (message.includes("Database '(default)' not found")) {
    return 'Firestore is not initialized. Create Firestore Database in Firebase Console.';
  }
  return message || fallback;
};

export default function AdminDoctors() {
  const { toast } = useToast();
  const [doctors, setDoctors] = useState<DoctorRecord[]>([]);
  const [branches, setBranches] = useState<Array<{ id: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState(ALL);
  const [statusFilter, setStatusFilter] = useState<DoctorStatus | typeof ALL>(ALL);
  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState<DoctorRecord | null>(null);
  const [viewTarget, setViewTarget] = useState<DoctorRecord | null>(null);
  const [doctorAppointments, setDoctorAppointments] = useState<Array<{ id: string; patientName: string; date: string; time: string; status: string }>>([]);
  const [form, setForm] = useState<DoctorForm>(DEFAULT_FORM);

  useEffect(() => {
    setLoading(true);
    const doctorsRef = collection(db, 'doctors');
    const unsubscribe = onSnapshot(doctorsRef, (snapshot) => {
      const data = snapshot.docs.map((docItem) => {
        const item = docItem.data() as Record<string, unknown>;
        return {
          id: docItem.id,
          userId: typeof item.userId === 'string' ? item.userId : '',
          name: String(item.name ?? ''),
          email: String(item.email ?? ''),
          accountPassword: typeof item.accountPassword === 'string' ? item.accountPassword : '',
          phone: String(item.phone ?? ''),
          specialty: String(item.specialty ?? 'General Medicine'),
          qualification: String(item.qualification ?? ''),
          branchId: String(item.branchId ?? ''),
          branchName: String(item.branchName ?? ''),
          consultationTypes: Array.isArray(item.consultationTypes)
            ? item.consultationTypes.map((value) => String(value).toLowerCase() as ConsultationType).filter((v) => v === 'online' || v === 'in-person')
            : ['in-person'],
          availableDays: Array.isArray(item.availableDays)
            ? item.availableDays.map((value) => String(value) as Weekday).filter((v) => WEEKDAYS.includes(v))
            : [],
          timeSlots: Array.isArray(item.timeSlots)
            ? item.timeSlots
              .map((slot) => ({
                start: String((slot as Record<string, unknown>).start ?? ''),
                end: String((slot as Record<string, unknown>).end ?? ''),
              }))
              .filter((slot) => slot.start && slot.end)
            : [],
          breakStart: typeof item.breakStart === 'string' ? item.breakStart : '',
          breakEnd: typeof item.breakEnd === 'string' ? item.breakEnd : '',
          unavailableDates: Array.isArray(item.unavailableDates) ? item.unavailableDates.map((value) => String(value)) : [],
          maxPatientsPerDay: Number(item.maxPatientsPerDay ?? 20),
          status: String(item.status ?? 'active') === 'inactive' ? 'inactive' : 'active',
          availabilityStatus: String(item.availabilityStatus ?? 'available') === 'unavailable' ? 'unavailable' : 'available',
          createdAt: toIso(item.createdAt),
          updatedAt: toIso(item.updatedAt),
        } satisfies DoctorRecord;
      });
      setDoctors(data);
      setLoading(false);
    }, (error) => {
      setLoading(false);
      toast({
        title: 'Failed to load doctors',
        description: getFirestoreErrorMessage(error, 'Please verify Firebase setup and rules.'),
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
    if (!viewTarget) {
      setDoctorAppointments([]);
      return;
    }
    const apptsRef = query(collection(db, 'appointments'), where('doctorId', '==', viewTarget.userId || viewTarget.id));
    const unsubscribe = onSnapshot(apptsRef, (snapshot) => {
      const data = snapshot.docs.map((docItem) => {
        const item = docItem.data() as Record<string, unknown>;
        return {
          id: docItem.id,
          patientName: String(item.patientName ?? 'Unknown'),
          date: String(item.date ?? ''),
          time: String(item.time ?? ''),
          status: String(item.status ?? 'pending'),
        };
      });
      setDoctorAppointments(data);
    });
    return () => unsubscribe();
  }, [viewTarget]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return doctors
      .filter((doctor) => {
        const matchSearch = !q || doctor.name.toLowerCase().includes(q) || doctor.email.toLowerCase().includes(q) || doctor.specialty.toLowerCase().includes(q);
        const matchBranch = branchFilter === ALL || doctor.branchId === branchFilter;
        const matchStatus = statusFilter === ALL || doctor.status === statusFilter;
        return matchSearch && matchBranch && matchStatus;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [doctors, search, branchFilter, statusFilter]);

  const summary = useMemo(() => {
    const specialties = new Set(doctors.map((doctor) => doctor.specialty).filter(Boolean));
    const active = doctors.filter((doctor) => doctor.status === 'active');
    const availableToday = active.filter((doctor) => doctor.availabilityStatus === 'available').length;
    const branchMap: Record<string, number> = {};
    doctors.forEach((doctor) => {
      if (!doctor.branchName) return;
      branchMap[doctor.branchName] = (branchMap[doctor.branchName] ?? 0) + 1;
    });
    const doctorsByBranch = Object.entries(branchMap).map(([name, count]) => `${name}: ${count}`).slice(0, 3).join(' | ') || '-';
    return {
      totalDoctors: doctors.length,
      availableToday,
      unavailableDoctors: doctors.filter((doctor) => doctor.availabilityStatus === 'unavailable').length,
      specialtiesCount: specialties.size,
      doctorsByBranch,
    };
  }, [doctors]);

  const closeForm = () => {
    setShowForm(false);
    setEditTarget(null);
    setForm(DEFAULT_FORM);
  };

  const openAdd = () => {
    const defaultBranch = branches[0];
    setForm({
      ...DEFAULT_FORM,
      branchId: defaultBranch?.id ?? '',
      branchName: defaultBranch?.name ?? '',
    });
    setShowForm(true);
  };

  const openEdit = (doctor: DoctorRecord) => {
    setEditTarget(doctor);
    setForm({
      userId: doctor.userId ?? '',
      name: doctor.name,
      email: doctor.email,
      accountPassword: '',
      phone: doctor.phone,
      specialty: doctor.specialty,
      qualification: doctor.qualification,
      branchId: doctor.branchId,
      branchName: doctor.branchName,
      consultationTypes: doctor.consultationTypes.length > 0 ? doctor.consultationTypes : ['in-person'],
      availableDays: doctor.availableDays.length > 0 ? doctor.availableDays : ['Monday', 'Wednesday', 'Friday'],
      timeSlots: doctor.timeSlots.length > 0 ? doctor.timeSlots : [{ start: '09:00', end: '12:00' }],
      breakStart: doctor.breakStart || '',
      breakEnd: doctor.breakEnd || '',
      unavailableDates: doctor.unavailableDates ?? [],
      maxPatientsPerDay: doctor.maxPatientsPerDay || 20,
      status: doctor.status,
      availabilityStatus: doctor.availabilityStatus,
    });
    setShowForm(true);
  };

  const toggleDay = (day: Weekday) => {
    setForm((prev) => {
      const hasDay = prev.availableDays.includes(day);
      return {
        ...prev,
        availableDays: hasDay ? prev.availableDays.filter((value) => value !== day) : [...prev.availableDays, day],
      };
    });
  };

  const toggleConsultationType = (type: ConsultationType) => {
    setForm((prev) => {
      const hasType = prev.consultationTypes.includes(type);
      const next = hasType ? prev.consultationTypes.filter((value) => value !== type) : [...prev.consultationTypes, type];
      return {
        ...prev,
        consultationTypes: next.length > 0 ? next : ['in-person'],
      };
    });
  };

  const setSlot = (index: number, key: 'start' | 'end', value: string) => {
    setForm((prev) => ({
      ...prev,
      timeSlots: prev.timeSlots.map((slot, slotIndex) => slotIndex === index ? { ...slot, [key]: value } : slot),
    }));
  };

  const addSlot = () => {
    setForm((prev) => ({ ...prev, timeSlots: [...prev.timeSlots, { start: '09:00', end: '10:00' }] }));
  };

  const removeSlot = (index: number) => {
    setForm((prev) => {
      if (prev.timeSlots.length <= 1) return prev;
      return { ...prev, timeSlots: prev.timeSlots.filter((_, slotIndex) => slotIndex !== index) };
    });
  };

  const handleSave = async () => {
    if (!form.name.trim() || !form.email.trim() || !form.phone.trim() || !form.specialty.trim() || !form.branchId) {
      toast({ title: 'Name, email, phone, specialty and branch are required', variant: 'destructive' });
      return;
    }
    if (!isValidEmail(form.email.trim())) {
      toast({ title: 'Invalid email address', variant: 'destructive' });
      return;
    }
    if (!editTarget && !(form.accountPassword ?? '').trim()) {
      toast({ title: 'Account password is required for new doctor', variant: 'destructive' });
      return;
    }
    if ((form.accountPassword ?? '').trim() && (form.accountPassword ?? '').trim().length < 6) {
      toast({ title: 'Password must be at least 6 characters', variant: 'destructive' });
      return;
    }
    if (!isValidPhone(form.phone.trim())) {
      toast({ title: 'Phone number must be exactly 10 digits', variant: 'destructive' });
      return;
    }
    if (form.availableDays.length === 0) {
      toast({ title: 'Select at least one available day', variant: 'destructive' });
      return;
    }
    if (form.timeSlots.some((slot) => !slot.start || !slot.end)) {
      toast({ title: 'Each time slot needs start and end time', variant: 'destructive' });
      return;
    }
    if (form.maxPatientsPerDay < 1) {
      toast({ title: 'Maximum patients per day must be at least 1', variant: 'destructive' });
      return;
    }

    const payload = {
      userId: form.userId?.trim() || '',
      name: form.name.trim(),
      email: form.email.trim(),
      ...(form.accountPassword?.trim() ? { accountPassword: form.accountPassword.trim() } : {}),
      phone: form.phone.trim(),
      specialty: form.specialty.trim(),
      qualification: form.qualification.trim(),
      branchId: form.branchId,
      branchName: form.branchName,
      consultationTypes: form.consultationTypes,
      availableDays: form.availableDays,
      timeSlots: form.timeSlots,
      breakStart: form.breakStart || '',
      breakEnd: form.breakEnd || '',
      unavailableDates: form.unavailableDates || [],
      maxPatientsPerDay: form.maxPatientsPerDay,
      status: form.status,
      availabilityStatus: form.availabilityStatus,
      updatedAt: serverTimestamp(),
    };

    try {
      if (editTarget) {
        await updateDoc(doc(db, 'doctors', editTarget.id), payload);
        const normalizedEmail = normalizeEmail(form.email);
        const existingUserById = form.userId
          ? await getDocs(query(collection(db, 'users'), where('__name__', '==', form.userId), limit(1)))
          : null;
        const existingUserByDoctor = await getDocs(query(collection(db, 'users'), where('doctorId', '==', editTarget.id), limit(1)));
        const userDoc = (!existingUserById || existingUserById.empty) ? existingUserByDoctor.docs[0] : existingUserById.docs[0];
        if (userDoc) {
          await updateDoc(userDoc.ref, {
            name: form.name.trim(),
            email: form.email.trim(),
            emailLower: normalizedEmail,
            phone: form.phone.trim(),
            role: 'doctor',
            status: form.status,
            branchId: form.branchId,
            branchName: form.branchName,
            doctorId: editTarget.id,
            ...(form.accountPassword?.trim() ? { accountPassword: form.accountPassword.trim() } : {}),
            updatedAt: serverTimestamp(),
          });
          if (!form.userId || form.userId !== userDoc.id) {
            await updateDoc(doc(db, 'doctors', editTarget.id), { userId: userDoc.id, updatedAt: serverTimestamp() });
          }
        } else {
          if (!(form.accountPassword ?? '').trim()) {
            toast({
              title: 'Doctor login password required',
              description: 'Enter a password to create missing doctor login account.',
              variant: 'destructive',
            });
            return;
          }
          const emailTaken = await getDocs(query(collection(db, 'users'), where('emailLower', '==', normalizedEmail), limit(1)));
          if (!emailTaken.empty) {
            toast({
              title: 'Doctor login email already exists',
              description: 'Use another email for this doctor account.',
              variant: 'destructive',
            });
            return;
          }
          const userRef = await addDoc(collection(db, 'users'), {
            name: form.name.trim(),
            email: form.email.trim(),
            emailLower: normalizedEmail,
            role: 'doctor',
            status: form.status,
            phone: form.phone.trim(),
            doctorId: editTarget.id,
            branchId: form.branchId,
            branchName: form.branchName,
            accountPassword: form.accountPassword.trim(),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await updateDoc(doc(db, 'doctors', editTarget.id), { userId: userRef.id, updatedAt: serverTimestamp() });
        }
        toast({ title: 'Doctor updated successfully' });
      } else {
        const normalizedEmail = normalizeEmail(form.email);
        const emailTaken = await getDocs(query(collection(db, 'users'), where('emailLower', '==', normalizedEmail), limit(1)));
        if (!emailTaken.empty) {
          toast({
            title: 'Doctor login email already exists',
            description: 'Use another email for this doctor account.',
            variant: 'destructive',
          });
          return;
        }
        const doctorRef = await addDoc(collection(db, 'doctors'), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        const userRef = await addDoc(collection(db, 'users'), {
          name: form.name.trim(),
          email: form.email.trim(),
          emailLower: normalizedEmail,
          role: 'doctor',
          status: form.status,
          phone: form.phone.trim(),
          doctorId: doctorRef.id,
          branchId: form.branchId,
          branchName: form.branchName,
          accountPassword: form.accountPassword.trim(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'doctors', doctorRef.id), {
          userId: userRef.id,
          updatedAt: serverTimestamp(),
        });
        toast({ title: 'Doctor added successfully' });
      }
      closeForm();
    } catch (error) {
      toast({
        title: 'Failed to save doctor',
        description: getFirestoreErrorMessage(error, 'Please try again.'),
        variant: 'destructive',
      });
    }
  };

  const toggleActiveStatus = async (doctor: DoctorRecord) => {
    const next = doctor.status === 'active' ? 'inactive' : 'active';
    try {
      await updateDoc(doc(db, 'doctors', doctor.id), { status: next, updatedAt: serverTimestamp() });
      toast({ title: `Doctor ${next === 'active' ? 'activated' : 'deactivated'}` });
    } catch (error) {
      toast({
        title: 'Failed to update doctor status',
        description: getFirestoreErrorMessage(error, 'Please try again.'),
        variant: 'destructive',
      });
    }
  };

  const toggleAvailabilityStatus = async (doctor: DoctorRecord) => {
    const next = doctor.availabilityStatus === 'available' ? 'unavailable' : 'available';
    try {
      await updateDoc(doc(db, 'doctors', doctor.id), { availabilityStatus: next, updatedAt: serverTimestamp() });
      toast({ title: `Doctor marked ${next}` });
    } catch (error) {
      toast({
        title: 'Failed to update availability',
        description: getFirestoreErrorMessage(error, 'Please try again.'),
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="space-y-6 animate-in-up">
      <PageHeader title="Doctor Management" description="Manage doctors, branch assignment and availability schedules">
        <Button className="rounded-xl gap-2" onClick={openAdd}>
          <Plus className="h-4 w-4" />
          Add Doctor
        </Button>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Card className="rounded-2xl">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Total Doctors</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold">{summary.totalDoctors}</p></CardContent>
        </Card>
        <Card className="rounded-2xl">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Available Today</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold">{summary.availableToday}</p></CardContent>
        </Card>
        <Card className="rounded-2xl">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Unavailable Doctors</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold">{summary.unavailableDoctors}</p></CardContent>
        </Card>
        <Card className="rounded-2xl">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Specialties Count</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold">{summary.specialtiesCount}</p></CardContent>
        </Card>
        <Card className="rounded-2xl">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Doctors by Branch</CardTitle></CardHeader>
          <CardContent><p className="text-sm font-medium">{summary.doctorsByBranch}</p></CardContent>
        </Card>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <div className="relative">
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search doctor name/email/specialty"
            className="rounded-xl pl-9"
          />
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs">🔍</span>
        </div>
        <Select value={branchFilter} onValueChange={setBranchFilter}>
          <SelectTrigger className="rounded-xl"><SelectValue placeholder="Filter by branch" /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All Branches</SelectItem>
            {branches.map((branch) => (
              <SelectItem key={branch.id} value={branch.id}>{branch.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as DoctorStatus | typeof ALL)}>
          <SelectTrigger className="rounded-xl"><SelectValue placeholder="Filter by status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All Statuses</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="inactive">Inactive</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-2xl border bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Specialty</TableHead>
              <TableHead>Branch</TableHead>
              <TableHead>Availability</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && (
              <TableRow>
                <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">Loading doctors...</TableCell>
              </TableRow>
            )}
            {!loading && filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">No doctors found.</TableCell>
              </TableRow>
            )}
            {!loading && filtered.map((doctor) => (
              <TableRow key={doctor.id}>
                <TableCell className="font-medium">{doctor.name}</TableCell>
                <TableCell className="text-sm text-muted-foreground">{doctor.email}</TableCell>
                <TableCell>{doctor.specialty}</TableCell>
                <TableCell>{doctor.branchName || '-'}</TableCell>
                <TableCell>
                  <Badge variant={doctor.availabilityStatus === 'available' ? 'default' : 'secondary'} className="rounded-full capitalize">
                    {doctor.availabilityStatus}
                  </Badge>
                </TableCell>
                <TableCell>
                  <Badge variant={doctor.status === 'active' ? 'default' : 'secondary'} className="rounded-full capitalize">
                    {doctor.status}
                  </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <Button size="icon" variant="outline" className="h-8 w-8 rounded-lg" title="View doctor details" onClick={() => setViewTarget(doctor)}>
                      <Eye className="h-4 w-4" />
                    </Button>
                    <Button size="icon" variant="outline" className="h-8 w-8 rounded-lg" title="Edit doctor" onClick={() => openEdit(doctor)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button size="sm" variant="outline" className="rounded-lg" onClick={() => toggleAvailabilityStatus(doctor)}>
                      {doctor.availabilityStatus === 'available' ? 'Set Unavailable' : 'Set Available'}
                    </Button>
                    <Button size="sm" variant="outline" className="rounded-lg" onClick={() => toggleActiveStatus(doctor)}>
                      {doctor.status === 'active' ? 'Deactivate' : 'Activate'}
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={showForm} onOpenChange={(open) => { if (!open) closeForm(); else setShowForm(true); }}>
        <DialogContent className="rounded-2xl w-[95vw] max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editTarget ? 'Edit Doctor' : 'Add Doctor'}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <Label>Full Name</Label>
                <Input value={form.name} onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))} className="rounded-xl" />
              </div>
              <div>
                <Label>Email</Label>
                <Input type="email" value={form.email} onChange={(event) => setForm((prev) => ({ ...prev, email: event.target.value }))} className="rounded-xl" />
              </div>
            </div>

            <div>
              <Label>Account Password {editTarget ? '(Optional)' : ''}</Label>
              <Input
                type="password"
                value={form.accountPassword ?? ''}
                onChange={(event) => setForm((prev) => ({ ...prev, accountPassword: event.target.value }))}
                className="rounded-xl"
                placeholder={editTarget ? 'Enter to change password' : 'Enter password'}
              />
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <Label>Phone</Label>
                <Input
                  value={form.phone}
                  onChange={(event) => setForm((prev) => ({ ...prev, phone: event.target.value.replace(/\D/g, '').slice(0, 10) }))}
                  className="rounded-xl"
                  inputMode="numeric"
                  maxLength={10}
                />
              </div>
              <div>
                <Label>Qualification</Label>
                <Input value={form.qualification} onChange={(event) => setForm((prev) => ({ ...prev, qualification: event.target.value }))} className="rounded-xl" />
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <Label>Specialty</Label>
                <Select value={form.specialty} onValueChange={(value) => setForm((prev) => ({ ...prev, specialty: value }))}>
                  <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {SPECIALTIES.map((specialty) => (
                      <SelectItem key={specialty} value={specialty}>{specialty}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Branch</Label>
                <Select
                  value={form.branchId}
                  onValueChange={(branchId) => {
                    const selected = branches.find((branch) => branch.id === branchId);
                    setForm((prev) => ({ ...prev, branchId, branchName: selected?.name ?? '' }));
                  }}
                >
                  <SelectTrigger className="rounded-xl"><SelectValue placeholder="Select branch" /></SelectTrigger>
                  <SelectContent>
                    {branches.map((branch) => (
                      <SelectItem key={branch.id} value={branch.id}>{branch.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label>Consultation Type</Label>
              <div className="flex gap-2 mt-2">
                <Button
                  type="button"
                  variant={form.consultationTypes.includes('online') ? 'default' : 'outline'}
                  className="rounded-xl"
                  onClick={() => toggleConsultationType('online')}
                >
                  Online
                </Button>
                <Button
                  type="button"
                  variant={form.consultationTypes.includes('in-person') ? 'default' : 'outline'}
                  className="rounded-xl"
                  onClick={() => toggleConsultationType('in-person')}
                >
                  In-person
                </Button>
              </div>
            </div>

            <div>
              <Label>Available Days</Label>
              <div className="flex flex-wrap gap-2 mt-2">
                {WEEKDAYS.map((day) => (
                  <Button
                    key={day}
                    type="button"
                    variant={form.availableDays.includes(day) ? 'default' : 'outline'}
                    className="rounded-xl"
                    onClick={() => toggleDay(day)}
                  >
                    {day.slice(0, 3)}
                  </Button>
                ))}
              </div>
            </div>

            <div>
              <Label>Available Time Slots</Label>
              <div className="space-y-2 mt-2">
                {form.timeSlots.map((slot, index) => (
                  <div key={`slot-${index}`} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                    <Input type="time" value={slot.start} onChange={(event) => setSlot(index, 'start', event.target.value)} className="rounded-xl" />
                    <Input type="time" value={slot.end} onChange={(event) => setSlot(index, 'end', event.target.value)} className="rounded-xl" />
                    <Button type="button" variant="outline" className="rounded-xl w-full sm:w-auto" onClick={() => removeSlot(index)}>Remove</Button>
                  </div>
                ))}
                <Button type="button" variant="outline" className="rounded-xl w-full sm:w-auto" onClick={addSlot}>Add Slot</Button>
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <Label>Break Time Start</Label>
                <Input type="time" value={form.breakStart} onChange={(event) => setForm((prev) => ({ ...prev, breakStart: event.target.value }))} className="rounded-xl" />
              </div>
              <div>
                <Label>Break Time End</Label>
                <Input type="time" value={form.breakEnd} onChange={(event) => setForm((prev) => ({ ...prev, breakEnd: event.target.value }))} className="rounded-xl" />
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <Label>Unavailable Dates (comma separated)</Label>
                <Input
                  value={(form.unavailableDates ?? []).join(', ')}
                  onChange={(event) => setForm((prev) => ({
                    ...prev,
                    unavailableDates: event.target.value.split(',').map((value) => value.trim()).filter(Boolean),
                  }))}
                  className="rounded-xl"
                  placeholder="2026-05-01, 2026-05-12"
                />
              </div>
              <div>
                <Label>Maximum Patients per Day</Label>
                <Input
                  type="number"
                  min={1}
                  value={form.maxPatientsPerDay}
                  onChange={(event) => setForm((prev) => ({ ...prev, maxPatientsPerDay: Math.max(1, Number(event.target.value) || 1) }))}
                  className="rounded-xl"
                />
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <Label>Status</Label>
                <Select value={form.status} onValueChange={(value) => setForm((prev) => ({ ...prev, status: value as DoctorStatus }))}>
                  <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Availability Status</Label>
                <Select value={form.availabilityStatus} onValueChange={(value) => setForm((prev) => ({ ...prev, availabilityStatus: value as AvailabilityStatus }))}>
                  <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="available">Available</SelectItem>
                    <SelectItem value="unavailable">Unavailable</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" className="rounded-xl" onClick={closeForm}>Cancel</Button>
            <Button className="rounded-xl" onClick={handleSave}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!viewTarget} onOpenChange={() => setViewTarget(null)}>
        <DialogContent className="rounded-2xl max-w-2xl">
          <DialogHeader>
            <DialogTitle>Doctor Details</DialogTitle>
          </DialogHeader>
          <div className="space-y-2 text-sm">
            <p><span className="text-muted-foreground">Name:</span> {viewTarget?.name}</p>
            <p><span className="text-muted-foreground">Email:</span> {viewTarget?.email}</p>
            <p><span className="text-muted-foreground">Phone:</span> {viewTarget?.phone}</p>
            <p><span className="text-muted-foreground">Specialty:</span> {viewTarget?.specialty}</p>
            <p><span className="text-muted-foreground">Qualification:</span> {viewTarget?.qualification || '-'}</p>
            <p><span className="text-muted-foreground">Branch:</span> {viewTarget?.branchName}</p>
            <p><span className="text-muted-foreground">Consultation Types:</span> {(viewTarget?.consultationTypes || []).join(', ') || '-'}</p>
            <p><span className="text-muted-foreground">Available Days:</span> {(viewTarget?.availableDays || []).join(', ') || '-'}</p>
            <p><span className="text-muted-foreground">Max Patients/Day:</span> {viewTarget?.maxPatientsPerDay}</p>
          </div>

          <div className="mt-2">
            <h4 className="font-medium mb-2">Doctor Appointments</h4>
            <div className="rounded-xl border overflow-hidden max-h-48 overflow-y-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Patient</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Time</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {doctorAppointments.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-muted-foreground py-6">No appointments found.</TableCell>
                    </TableRow>
                  )}
                  {doctorAppointments.map((appointment) => (
                    <TableRow key={appointment.id}>
                      <TableCell>{appointment.patientName}</TableCell>
                      <TableCell>{appointment.date}</TableCell>
                      <TableCell>{appointment.time}</TableCell>
                      <TableCell className="capitalize">{appointment.status}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
