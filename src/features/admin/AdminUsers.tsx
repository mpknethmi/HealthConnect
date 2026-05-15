import { useEffect, useMemo, useState } from 'react';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Search, RotateCcw, Trash2, Pencil } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { db } from '@/lib/firebase';
import { collection, deleteDoc, doc, onSnapshot, updateDoc } from 'firebase/firestore';
import { Label } from '@/components/ui/label';

type ManageableRole = 'patient' | 'doctor' | 'admin' | 'ambulance';
type UserStatus = 'active' | 'inactive';

type ManagedUser = {
  id: string;
  name: string;
  email: string;
  role: ManageableRole;
  status: UserStatus;
  phone?: string;
  createdAt: string;
  lastLoginAt?: string;
  source: 'users' | 'doctors';
};

type EditForm = {
  name: string;
  email: string;
  phone: string;
  status: UserStatus;
};

const ROLE_OPTIONS: ManageableRole[] = ['admin', 'patient', 'doctor', 'ambulance'];
const ALL = 'all';

const roleLabel = (role: ManageableRole) => {
  if (role === 'ambulance') return 'Ambulance';
  return role.charAt(0).toUpperCase() + role.slice(1);
};

const normalizeRole = (value: unknown): ManageableRole => {
  const role = String(value ?? 'patient').toLowerCase();
  if (role === 'ambulance_staff') return 'ambulance';
  if (role === 'branch_admin') return 'admin';
  if (role === 'inpatient' || role === 'outpatient') return 'patient';
  if (ROLE_OPTIONS.includes(role as ManageableRole)) {
    return role as ManageableRole;
  }
  return 'patient';
};

const normalizeStatus = (value: unknown): UserStatus => {
  const status = String(value ?? 'active').toLowerCase();
  return status === 'inactive' || status === 'disabled' || status === 'deactivated' ? 'inactive' : 'active';
};

const isValidEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
const isValidPhone = (value: string) => !value.trim() || /^[0-9]{10}$/.test(value.trim());

const toIso = (value: unknown) => {
  if (!value) return new Date().toISOString();
  if (typeof value === 'string') return value;
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof value.toDate === 'function') {
    return (value.toDate() as Date).toISOString();
  }
  return new Date().toISOString();
};

const getFirestoreErrorMessage = (error: unknown, fallback: string) => {
  const message = (typeof error === 'object' && error !== null && 'message' in error)
    ? String(error.message)
    : '';
  if (message.includes("Database '(default)' not found")) {
    return 'Firestore is not initialized. Create Firestore Database in Firebase Console.';
  }
  if (message.includes('Missing or insufficient permissions')) {
    return 'Firestore rules are blocking access. Update rules for users collection reads/writes.';
  }
  return message || fallback;
};

export default function AdminUsers() {
  const { toast } = useToast();
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [doctorUsers, setDoctorUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<ManageableRole | typeof ALL>(ALL);
  const [statusFilter, setStatusFilter] = useState<UserStatus | typeof ALL>(ALL);
  const [viewTarget, setViewTarget] = useState<ManagedUser | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ManagedUser | null>(null);
  const [editTarget, setEditTarget] = useState<ManagedUser | null>(null);
  const [editForm, setEditForm] = useState<EditForm>({
    name: '',
    email: '',
    phone: '',
    status: 'active',
  });

  useEffect(() => {
    setLoading(true);
    const usersRef = collection(db, 'users');
    const unsubscribe = onSnapshot(usersRef, (snapshot) => {
      const nextUsers = snapshot.docs.map((docItem) => {
        const data = docItem.data() as Record<string, unknown>;
        return {
          id: docItem.id,
          name: String(data.name ?? 'Unknown user'),
          email: String(data.email ?? ''),
          role: normalizeRole(data.role),
          status: normalizeStatus(data.status),
          phone: typeof data.phone === 'string' ? data.phone : undefined,
          createdAt: toIso(data.createdAt),
          lastLoginAt: data.lastLoginAt ? toIso(data.lastLoginAt) : undefined,
          source: 'users',
        } satisfies ManagedUser;
      });
      setUsers(nextUsers);
      setLoading(false);
    }, (error) => {
      setLoading(false);
      toast({
        title: 'Failed to load users',
        description: getFirestoreErrorMessage(error, 'Please verify Firebase setup and permissions.'),
        variant: 'destructive',
      });
    });

    return () => unsubscribe();
  }, [toast]);

  useEffect(() => {
    const doctorsRef = collection(db, 'doctors');
    const unsubscribe = onSnapshot(doctorsRef, (snapshot) => {
      const nextDoctors = snapshot.docs.map((docItem) => {
        const data = docItem.data() as Record<string, unknown>;
        return {
          id: docItem.id,
          name: String(data.name ?? 'Unknown doctor'),
          email: String(data.email ?? ''),
          role: 'doctor' as const,
          status: normalizeStatus(data.status),
          phone: typeof data.phone === 'string' ? data.phone : undefined,
          createdAt: toIso(data.createdAt),
          lastLoginAt: undefined,
          source: 'doctors' as const,
        } satisfies ManagedUser;
      });
      setDoctorUsers(nextDoctors);
    });

    return () => unsubscribe();
  }, []);

  const allUsers = useMemo(() => {
    const byEmail = new Map<string, ManagedUser>();
    users.forEach((user) => {
      const key = user.email.trim().toLowerCase() || `users:${user.id}`;
      byEmail.set(key, user);
    });
    doctorUsers.forEach((doctor) => {
      const key = doctor.email.trim().toLowerCase() || `doctors:${doctor.id}`;
      if (!byEmail.has(key)) {
        byEmail.set(key, doctor);
      }
    });
    return Array.from(byEmail.values());
  }, [users, doctorUsers]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return allUsers
      .filter((user) => {
        const matchesSearch = !query
          || user.name.toLowerCase().includes(query)
          || user.email.toLowerCase().includes(query);
        const matchesRole = roleFilter === ALL || user.role === roleFilter;
        const matchesStatus = statusFilter === ALL || user.status === statusFilter;
        return matchesSearch && matchesRole && matchesStatus;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [allUsers, search, roleFilter, statusFilter]);

  const summary = useMemo(() => {
    const patientCount = allUsers.filter((user) => user.role === 'patient').length;
    const doctorCount = allUsers.filter((user) => user.role === 'doctor').length;
    const adminCount = allUsers.filter((user) => user.role === 'admin').length;
    const inactiveCount = allUsers.filter((user) => user.status === 'inactive').length;
    return {
      total: allUsers.length,
      patients: patientCount,
      doctors: doctorCount,
      admins: adminCount,
      inactive: inactiveCount,
    };
  }, [allUsers]);

  const openEdit = (user: ManagedUser) => {
    setEditTarget(user);
    setEditForm({
      name: user.name,
      email: user.email,
      phone: user.phone ?? '',
      status: user.status,
    });
  };

  const handleEditSave = async () => {
    if (!editTarget) return;
    if (!editForm.name.trim()) {
      toast({ title: 'Name is required', variant: 'destructive' });
      return;
    }
    if (!isValidEmail(editForm.email)) {
      toast({ title: 'Invalid email address', variant: 'destructive' });
      return;
    }
    if (!isValidPhone(editForm.phone)) {
      toast({ title: 'Phone must be exactly 10 digits', variant: 'destructive' });
      return;
    }

    const payload = editTarget.source === 'doctors'
      ? {
          name: editForm.name.trim(),
          email: editForm.email.trim(),
          phone: editForm.phone.trim(),
          status: editForm.status,
        }
      : {
          name: editForm.name.trim(),
          email: editForm.email.trim(),
          emailLower: editForm.email.trim().toLowerCase(),
          phone: editForm.phone.trim(),
          status: editForm.status,
        };

    try {
      await updateDoc(doc(db, editTarget.source, editTarget.id), payload);
      toast({ title: 'User updated successfully' });
      setEditTarget(null);
    } catch (error) {
      toast({
        title: 'Failed to update user',
        description: getFirestoreErrorMessage(error, 'Please try again.'),
        variant: 'destructive',
      });
    }
  };

  const toggleActive = async (user: ManagedUser) => {
    const nextStatus: UserStatus = user.status === 'active' ? 'inactive' : 'active';
    try {
      await updateDoc(doc(db, user.source, user.id), { status: nextStatus });
      toast({ title: `User ${nextStatus === 'active' ? 'activated' : 'deactivated'}` });
    } catch (error) {
      toast({
        title: 'Failed to update status',
        description: getFirestoreErrorMessage(error, 'Please try again.'),
        variant: 'destructive',
      });
    }
  };

  const resetPasswordSimulation = (user: ManagedUser) => {
    toast({
      title: 'Password reset simulation',
      description: `Reset link simulated for ${user.email}`,
    });
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteDoc(doc(db, deleteTarget.source, deleteTarget.id));
      toast({ title: 'User deleted successfully' });
      setDeleteTarget(null);
    } catch (error) {
      toast({
        title: 'Failed to delete user',
        description: getFirestoreErrorMessage(error, 'Please try again.'),
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="space-y-6 animate-in-up">
      <PageHeader title="User Management" description="Manage system users and roles" />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Card className="rounded-2xl">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Total Users</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold">{summary.total}</p></CardContent>
        </Card>
        <Card className="rounded-2xl">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Patients</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold">{summary.patients}</p></CardContent>
        </Card>
        <Card className="rounded-2xl">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Doctors</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold">{summary.doctors}</p></CardContent>
        </Card>
        <Card className="rounded-2xl">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Admins</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold">{summary.admins}</p></CardContent>
        </Card>
        <Card className="rounded-2xl">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Inactive Users</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold">{summary.inactive}</p></CardContent>
        </Card>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search users..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 rounded-xl" />
        </div>
        <Select value={roleFilter} onValueChange={setRoleFilter}>
          <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All Roles</SelectItem>
            {ROLE_OPTIONS.map((role) => (
              <SelectItem key={role} value={role}>{roleLabel(role)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All Statuses</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="inactive">Inactive</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="flex gap-2">
        <Button size="sm" variant={roleFilter === 'doctor' ? 'default' : 'outline'} className="rounded-xl" onClick={() => setRoleFilter('doctor')}>
          Doctors
        </Button>
        <Button
          size="sm"
          variant={roleFilter === 'patient' ? 'default' : 'outline'}
          className="rounded-xl"
          onClick={() => setRoleFilter('patient')}
        >
          Patients
        </Button>
        <Button size="sm" variant={roleFilter === ALL ? 'default' : 'outline'} className="rounded-xl" onClick={() => setRoleFilter(ALL)}>
          All Users
        </Button>
      </div>

      <div className="rounded-2xl border bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Joined</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && (
              <TableRow>
                <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">Loading users...</TableCell>
              </TableRow>
            )}
            {!loading && filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">No users found.</TableCell>
              </TableRow>
            )}
            {!loading && filtered.map(user => (
              <TableRow key={user.id}>
                <TableCell className="font-medium">{user.name}</TableCell>
                <TableCell className="text-sm text-muted-foreground">{user.email}</TableCell>
                <TableCell>
                  <Badge variant="outline" className="rounded-full">{roleLabel(user.role)}</Badge>
                </TableCell>
                <TableCell>
                  <Badge variant={user.status === 'active' ? 'default' : 'secondary'} className="rounded-full capitalize">
                    {user.status}
                  </Badge>
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">{new Date(user.createdAt).toLocaleDateString()}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="outline" className="rounded-lg" onClick={() => setViewTarget(user)}>
                      View
                    </Button>
                    <Button size="sm" variant="outline" className="rounded-lg gap-1" onClick={() => openEdit(user)}>
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </Button>
                    <Button size="sm" variant="outline" className="rounded-lg" onClick={() => toggleActive(user)}>
                      {user.status === 'active' ? 'Disable' : 'Activate'}
                    </Button>
                    <Button size="sm" variant="ghost" className="rounded-lg" onClick={() => resetPasswordSimulation(user)}>
                      <RotateCcw className="h-4 w-4" />
                    </Button>
                    <Button size="sm" variant="ghost" className="rounded-lg text-destructive" onClick={() => setDeleteTarget(user)}>
                      <Trash2 className="h-4 w-4" />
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
          <DialogHeader><DialogTitle>User Details</DialogTitle></DialogHeader>
          <div className="space-y-2 text-sm">
            <p><span className="text-muted-foreground">Name:</span> {viewTarget?.name}</p>
            <p><span className="text-muted-foreground">Email:</span> {viewTarget?.email}</p>
            <p><span className="text-muted-foreground">Role:</span> {viewTarget ? roleLabel(viewTarget.role) : '-'}</p>
            <p><span className="text-muted-foreground">Status:</span> {viewTarget?.status}</p>
            <p><span className="text-muted-foreground">Phone:</span> {viewTarget?.phone || '-'}</p>
            <p><span className="text-muted-foreground">Joined:</span> {viewTarget?.createdAt ? new Date(viewTarget.createdAt).toLocaleString() : '-'}</p>
            <p><span className="text-muted-foreground">Last login:</span> {viewTarget?.lastLoginAt ? new Date(viewTarget.lastLoginAt).toLocaleString() : '-'}</p>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={() => setDeleteTarget(null)}
        title="Delete User"
        description={`Are you sure you want to delete ${deleteTarget?.name ?? 'this user'}? This action cannot be undone.`}
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={handleDelete}
      />

      <Dialog open={!!editTarget} onOpenChange={() => setEditTarget(null)}>
        <DialogContent className="rounded-2xl">
          <DialogHeader><DialogTitle>Edit User</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Name</Label>
              <Input value={editForm.name} onChange={(event) => setEditForm((prev) => ({ ...prev, name: event.target.value }))} className="rounded-xl" />
            </div>
            <div>
              <Label>Email</Label>
              <Input type="email" value={editForm.email} onChange={(event) => setEditForm((prev) => ({ ...prev, email: event.target.value }))} className="rounded-xl" />
            </div>
            <div>
              <Label>Phone</Label>
              <Input
                value={editForm.phone}
                onChange={(event) => setEditForm((prev) => ({ ...prev, phone: event.target.value.replace(/\D/g, '').slice(0, 10) }))}
                className="rounded-xl"
                inputMode="numeric"
                maxLength={10}
              />
            </div>
            <div>
              <Label>Status</Label>
              <Select value={editForm.status} onValueChange={(value) => setEditForm((prev) => ({ ...prev, status: value as UserStatus }))}>
                <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" className="rounded-xl" onClick={() => setEditTarget(null)}>Cancel</Button>
              <Button className="rounded-xl" onClick={handleEditSave}>Save</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
