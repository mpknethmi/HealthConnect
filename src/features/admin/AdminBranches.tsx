import { useEffect, useMemo, useState } from 'react';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, Pencil, Trash2, Eye } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useNavigate } from 'react-router-dom';
import { addDoc, collection, deleteDoc, doc, getDocs, limit, onSnapshot, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';

type BranchStatus = 'active' | 'inactive';

type BranchRecord = {
  id: string;
  name: string;
  address: string;
  city: string;
  phone: string;
  email: string;
  latitude: number;
  longitude: number;
  status: BranchStatus;
  openingHours?: string;
  branchManager?: string;
  emergencyContact?: string;
  createdAt: string;
  updatedAt?: string;
};

type BranchResourceSnapshot = {
  icuTotal: number;
  icuAvailable: number;
  opdTotal: number;
  opdAvailable: number;
  ambulancesTotal: number;
  ambulancesAvailable: number;
};

type BranchForm = Omit<BranchRecord, 'id' | 'createdAt' | 'updatedAt'>;

const DEFAULT_FORM: BranchForm = {
  name: '',
  address: '',
  city: '',
  phone: '',
  email: '',
  latitude: 0,
  longitude: 0,
  status: 'active',
  openingHours: '',
  branchManager: '',
  emergencyContact: '',
};

type BranchLoginForm = {
  loginEmail: string;
  loginPassword: string;
};

const DEFAULT_LOGIN_FORM: BranchLoginForm = {
  loginEmail: '',
  loginPassword: '',
};

type BranchResourceForm = {
  icuTotal: number;
  opdTotal: number;
  ambulancesTotal: number;
};

const DEFAULT_RESOURCE_FORM: BranchResourceForm = {
  icuTotal: 0,
  opdTotal: 0,
  ambulancesTotal: 0,
};

const toIso = (value: unknown) => {
  if (!value) return new Date().toISOString();
  if (typeof value === 'string') return value;
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof value.toDate === 'function') {
    return (value.toDate() as Date).toISOString();
  }
  return new Date().toISOString();
};

const toNumber = (value: unknown) => {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
};

const getFirestoreErrorMessage = (error: unknown, fallback: string) => {
  const message = (typeof error === 'object' && error !== null && 'message' in error)
    ? String(error.message)
    : '';
  if (message.includes("Database '(default)' not found")) {
    return 'Firestore is not initialized. Create Firestore Database in Firebase Console.';
  }
  if (message.includes('Missing or insufficient permissions')) {
    return 'Firestore rules are blocking access. Update rules for branches/hospitalResources collections.';
  }
  return message || fallback;
};

const isValidEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const isValidPhone = (value: string) => /^[0-9]{10}$/.test(value.trim());

export default function AdminBranches() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [branches, setBranches] = useState<BranchRecord[]>([]);
  const [resourceByBranch, setResourceByBranch] = useState<Record<string, BranchResourceSnapshot>>({});
  const [loading, setLoading] = useState(true);
  const [editBranch, setEditBranch] = useState<BranchRecord | null>(null);
  const [viewBranch, setViewBranch] = useState<BranchRecord | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BranchRecord | null>(null);
  const [form, setForm] = useState<BranchForm>(DEFAULT_FORM);
  const [loginForm, setLoginForm] = useState<BranchLoginForm>(DEFAULT_LOGIN_FORM);
  const [resourceForm, setResourceForm] = useState<BranchResourceForm>(DEFAULT_RESOURCE_FORM);

  useEffect(() => {
    setLoading(true);
    const branchesRef = collection(db, 'branches');
    const unsubscribe = onSnapshot(branchesRef, (snapshot) => {
      const data = snapshot.docs.map((docItem) => {
        const item = docItem.data() as Record<string, unknown>;
        return {
          id: docItem.id,
          name: String(item.name ?? ''),
          address: String(item.address ?? ''),
          city: String(item.city ?? ''),
          phone: String(item.phone ?? ''),
          email: String(item.email ?? ''),
          latitude: toNumber(item.latitude),
          longitude: toNumber(item.longitude),
          status: String(item.status ?? 'active') === 'inactive' ? 'inactive' : 'active',
          openingHours: typeof item.openingHours === 'string' ? item.openingHours : '',
          branchManager: typeof item.branchManager === 'string' ? item.branchManager : '',
          emergencyContact: typeof item.emergencyContact === 'string' ? item.emergencyContact : '',
          createdAt: toIso(item.createdAt),
          updatedAt: item.updatedAt ? toIso(item.updatedAt) : undefined,
        } satisfies BranchRecord;
      });
      setBranches(data);
      setLoading(false);
    }, (error) => {
      setLoading(false);
      toast({
        title: 'Failed to load branches',
        description: getFirestoreErrorMessage(error, 'Please check Firebase setup and rules.'),
        variant: 'destructive',
      });
    });

    return () => unsubscribe();
  }, [toast]);

  useEffect(() => {
    const resourcesRef = collection(db, 'hospitalResources');
    const unsubscribe = onSnapshot(resourcesRef, (snapshot) => {
      const map: Record<string, BranchResourceSnapshot> = {};

      snapshot.docs.forEach((docItem) => {
        const data = docItem.data() as Record<string, unknown>;
        const branchId = String(data.branchId ?? '');
        if (!branchId) return;

        if (!map[branchId]) {
          map[branchId] = {
            icuTotal: 0,
            icuAvailable: 0,
            opdTotal: 0,
            opdAvailable: 0,
            ambulancesTotal: 0,
            ambulancesAvailable: 0,
          };
        }

        if (typeof data.icuTotal !== 'undefined') {
          map[branchId].icuTotal = toNumber(data.icuTotal);
          map[branchId].icuAvailable = toNumber(data.icuAvailable);
          map[branchId].opdTotal = toNumber(data.opdTotal);
          map[branchId].opdAvailable = toNumber(data.opdAvailable);
          map[branchId].ambulancesTotal = toNumber(data.ambulancesTotal);
          map[branchId].ambulancesAvailable = toNumber(data.ambulancesAvailable);
          return;
        }

        const resourceType = String(data.resourceType ?? '').toLowerCase();
        const total = toNumber(data.total);
        const available = toNumber(data.available);
        if (resourceType.includes('icu')) {
          map[branchId].icuTotal += total;
          map[branchId].icuAvailable += available;
        } else if (resourceType.includes('opd')) {
          map[branchId].opdTotal += total;
          map[branchId].opdAvailable += available;
        } else if (resourceType.includes('ambulance')) {
          map[branchId].ambulancesTotal += total;
          map[branchId].ambulancesAvailable += available;
        }
      });

      setResourceByBranch(map);
    });

    return () => unsubscribe();
  }, []);

  const summary = useMemo(() => {
    const activeBranches = branches.filter((branch) => branch.status === 'active').length;
    let availableICU = 0;
    let availableAmbulances = 0;
    Object.values(resourceByBranch).forEach((item) => {
      availableICU += item.icuAvailable;
      availableAmbulances += item.ambulancesAvailable;
    });
    return {
      totalBranches: branches.length,
      activeBranches,
      availableICU,
      availableAmbulances,
    };
  }, [branches, resourceByBranch]);

  const closeForm = () => {
    setShowForm(false);
    setEditBranch(null);
    setForm(DEFAULT_FORM);
    setLoginForm(DEFAULT_LOGIN_FORM);
    setResourceForm(DEFAULT_RESOURCE_FORM);
  };

  const openNew = () => {
    setEditBranch(null);
    setForm(DEFAULT_FORM);
    setLoginForm(DEFAULT_LOGIN_FORM);
    setResourceForm(DEFAULT_RESOURCE_FORM);
    setShowForm(true);
  };

  const openEdit = async (branch: BranchRecord) => {
    setEditBranch(branch);
    setForm({
      name: branch.name,
      address: branch.address,
      city: branch.city,
      phone: branch.phone,
      email: branch.email,
      latitude: branch.latitude,
      longitude: branch.longitude,
      status: branch.status,
      openingHours: branch.openingHours ?? '',
      branchManager: branch.branchManager ?? '',
      emergencyContact: branch.emergencyContact ?? '',
    });
    const existingBranchUser = await getDocs(
      query(collection(db, 'users'), where('branchId', '==', branch.id), where('role', '==', 'branch_admin'), limit(1)),
    );
    setLoginForm({
      loginEmail: existingBranchUser.empty
        ? ''
        : String(existingBranchUser.docs[0].data().email ?? ''),
      loginPassword: '',
    });
    const resourceSnapshot = resourceByBranch[branch.id];
    setResourceForm({
      icuTotal: resourceSnapshot?.icuTotal ?? 0,
      opdTotal: resourceSnapshot?.opdTotal ?? 0,
      ambulancesTotal: resourceSnapshot?.ambulancesTotal ?? 0,
    });
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!form.name.trim() || !form.address.trim() || !form.city.trim() || !form.phone.trim()) {
      toast({ title: 'Name, address, city and contact number are required', variant: 'destructive' });
      return;
    }
    if (!isValidPhone(form.phone)) {
      toast({
        title: 'Invalid phone number',
        description: 'Use exactly 10 digits.',
        variant: 'destructive',
      });
      return;
    }
    if (form.email.trim() && !isValidEmail(form.email.trim())) {
      toast({
        title: 'Invalid email address',
        description: 'Please enter a valid email (example@domain.com).',
        variant: 'destructive',
      });
      return;
    }
    if (form.emergencyContact?.trim() && !isValidPhone(form.emergencyContact)) {
      toast({
        title: 'Invalid emergency contact number',
        description: 'Use exactly 10 digits.',
        variant: 'destructive',
      });
      return;
    }
    if (form.latitude < -90 || form.latitude > 90) {
      toast({
        title: 'Invalid latitude',
        description: 'Latitude must be between -90 and 90.',
        variant: 'destructive',
      });
      return;
    }
    if (form.longitude < -180 || form.longitude > 180) {
      toast({
        title: 'Invalid longitude',
        description: 'Longitude must be between -180 and 180.',
        variant: 'destructive',
      });
      return;
    }
    if (resourceForm.icuTotal < 0 || resourceForm.opdTotal < 0 || resourceForm.ambulancesTotal < 0) {
      toast({
        title: 'Invalid resource values',
        description: 'ICU, OPD and ambulance counts must be 0 or greater.',
        variant: 'destructive',
      });
      return;
    }
    const normalizedLoginEmail = loginForm.loginEmail.trim().toLowerCase();
    const normalizedPassword = loginForm.loginPassword.trim();
    if (!normalizedLoginEmail || !isValidEmail(normalizedLoginEmail)) {
      toast({
        title: 'Branch login email is required',
        description: 'Enter a valid login email for this branch dashboard.',
        variant: 'destructive',
      });
      return;
    }
    if (!editBranch && normalizedPassword.length < 6) {
      toast({
        title: 'Branch login password is required',
        description: 'Password must be at least 6 characters.',
        variant: 'destructive',
      });
      return;
    }

    const payload = {
      ...form,
      phone: form.phone.trim(),
      email: form.email.trim(),
      latitude: toNumber(form.latitude),
      longitude: toNumber(form.longitude),
      updatedAt: serverTimestamp(),
    };

    try {
      if (editBranch) {
        await updateDoc(doc(db, 'branches', editBranch.id), payload);
        await setDoc(doc(db, 'hospitalResources', `branch_${editBranch.id}`), {
          branchId: editBranch.id,
          branchName: form.name.trim(),
          icuTotal: resourceForm.icuTotal,
          icuAvailable: resourceForm.icuTotal,
          opdTotal: resourceForm.opdTotal,
          opdAvailable: resourceForm.opdTotal,
          ambulancesTotal: resourceForm.ambulancesTotal,
          ambulancesAvailable: resourceForm.ambulancesTotal,
          updatedAt: serverTimestamp(),
        }, { merge: true });
        const existingBranchUser = await getDocs(
          query(collection(db, 'users'), where('branchId', '==', editBranch.id), where('role', '==', 'branch_admin'), limit(1)),
        );
        if (!existingBranchUser.empty) {
          await updateDoc(existingBranchUser.docs[0].ref, {
            name: `${form.name.trim()} Branch Admin`,
            email: normalizedLoginEmail,
            emailLower: normalizedLoginEmail,
            ...(normalizedPassword ? { accountPassword: normalizedPassword } : {}),
            branchId: editBranch.id,
            branchName: form.name.trim(),
            status: form.status === 'active' ? 'active' : 'inactive',
            updatedAt: serverTimestamp(),
          });
        } else {
          const emailUsed = await getDocs(query(collection(db, 'users'), where('emailLower', '==', normalizedLoginEmail), limit(1)));
          if (!emailUsed.empty) {
            throw new Error('Branch login email already exists in users.');
          }
          await addDoc(collection(db, 'users'), {
            name: `${form.name.trim()} Branch Admin`,
            email: normalizedLoginEmail,
            emailLower: normalizedLoginEmail,
            role: 'branch_admin',
            status: form.status === 'active' ? 'active' : 'inactive',
            branchId: editBranch.id,
            branchName: form.name.trim(),
            accountPassword: normalizedPassword || 'changeme123',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        toast({ title: 'Branch updated successfully' });
      } else {
        const emailUsed = await getDocs(query(collection(db, 'users'), where('emailLower', '==', normalizedLoginEmail), limit(1)));
        if (!emailUsed.empty) {
          toast({
            title: 'Branch login email already exists',
            description: 'Use another email for this branch account.',
            variant: 'destructive',
          });
          return;
        }
        const created = await addDoc(collection(db, 'branches'), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        await setDoc(doc(db, 'hospitalResources', `branch_${created.id}`), {
          branchId: created.id,
          branchName: form.name.trim(),
          icuTotal: resourceForm.icuTotal,
          icuAvailable: resourceForm.icuTotal,
          opdTotal: resourceForm.opdTotal,
          opdAvailable: resourceForm.opdTotal,
          ambulancesTotal: resourceForm.ambulancesTotal,
          ambulancesAvailable: resourceForm.ambulancesTotal,
          updatedAt: serverTimestamp(),
        }, { merge: true });
        await addDoc(collection(db, 'users'), {
          name: `${form.name.trim()} Branch Admin`,
          email: normalizedLoginEmail,
          emailLower: normalizedLoginEmail,
          role: 'branch_admin',
          status: form.status === 'active' ? 'active' : 'inactive',
          branchId: created.id,
          branchName: form.name.trim(),
          accountPassword: normalizedPassword,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        toast({ title: 'Branch created successfully' });
      }
      closeForm();
    } catch (error) {
      toast({
        title: 'Failed to save branch',
        description: getFirestoreErrorMessage(error, 'Please try again.'),
        variant: 'destructive',
      });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteDoc(doc(db, 'branches', deleteTarget.id));
      setDeleteTarget(null);
      toast({ title: 'Branch deleted successfully' });
    } catch (error) {
      toast({
        title: 'Failed to delete branch',
        description: getFirestoreErrorMessage(error, 'Please try again.'),
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="space-y-6 animate-in-up">
      <PageHeader title="Hospital Branches" description="Manage hospital locations">
        <Button className="rounded-xl gap-2" onClick={openNew}><Plus className="h-4 w-4" /> Add Branch</Button>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="rounded-2xl">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Total Branches</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold">{summary.totalBranches}</p></CardContent>
        </Card>
        <Card className="rounded-2xl">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Active Branches</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold">{summary.activeBranches}</p></CardContent>
        </Card>
        <Card className="rounded-2xl">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Available ICU Beds</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold">{summary.availableICU}</p></CardContent>
        </Card>
        <Card className="rounded-2xl">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Available Ambulances</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold">{summary.availableAmbulances}</p></CardContent>
        </Card>
      </div>

      <div className="rounded-2xl border bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Address</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>ICU</TableHead>
              <TableHead>OPD</TableHead>
              <TableHead>Ambulances</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && (
              <TableRow>
                <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">Loading branches...</TableCell>
              </TableRow>
            )}
            {!loading && branches.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">No branches found.</TableCell>
              </TableRow>
            )}
            {!loading && branches.map(branch => {
              const resources = resourceByBranch[branch.id] ?? {
                icuTotal: 0,
                icuAvailable: 0,
                opdTotal: 0,
                opdAvailable: 0,
                ambulancesTotal: 0,
                ambulancesAvailable: 0,
              };
              return (
                <TableRow key={branch.id}>
                  <TableCell className="font-medium">{branch.name}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{branch.address}, {branch.city}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{branch.phone}</TableCell>
                  <TableCell>
                    <Badge variant={branch.status === 'active' ? 'default' : 'secondary'} className="rounded-full capitalize">
                      {branch.status}
                    </Badge>
                  </TableCell>
                  <TableCell>{resources.icuAvailable}/{resources.icuTotal}</TableCell>
                  <TableCell>{resources.opdAvailable}/{resources.opdTotal}</TableCell>
                  <TableCell>{resources.ambulancesAvailable}/{resources.ambulancesTotal}</TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Button size="sm" variant="outline" className="rounded-lg" onClick={() => setViewBranch(branch)}>
                        <Eye className="h-3.5 w-3.5" />
                      </Button>
                      <Button size="sm" variant="outline" className="rounded-lg" onClick={() => void openEdit(branch)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button size="sm" variant="outline" className="rounded-lg" onClick={() => navigate('/admin/resources')}>
                        Resources
                      </Button>
                      <Button size="sm" variant="ghost" className="rounded-lg text-destructive" onClick={() => setDeleteTarget(branch)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <Dialog open={showForm} onOpenChange={(open) => { if (!open) closeForm(); else setShowForm(true); }}>
        <DialogContent className="w-[95vw] max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl p-4 sm:p-6">
          <DialogHeader><DialogTitle>{editBranch ? 'Edit Branch' : 'New Branch'}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div><Label>Branch Name</Label><Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} className="rounded-xl" /></div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div><Label>Address</Label><Input value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} className="rounded-xl" /></div>
              <div><Label>City</Label><Input value={form.city} onChange={e => setForm(f => ({ ...f, city: e.target.value }))} className="rounded-xl" /></div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <Label>ICU Beds</Label>
                <Input
                  type="number"
                  min={0}
                  value={resourceForm.icuTotal}
                  onChange={e => setResourceForm(r => ({ ...r, icuTotal: toNumber(e.target.value) }))}
                  className="rounded-xl"
                />
              </div>
              <div>
                <Label>OPD Beds</Label>
                <Input
                  type="number"
                  min={0}
                  value={resourceForm.opdTotal}
                  onChange={e => setResourceForm(r => ({ ...r, opdTotal: toNumber(e.target.value) }))}
                  className="rounded-xl"
                />
              </div>
              <div>
                <Label>Ambulances</Label>
                <Input
                  type="number"
                  min={0}
                  value={resourceForm.ambulancesTotal}
                  onChange={e => setResourceForm(r => ({ ...r, ambulancesTotal: toNumber(e.target.value) }))}
                  className="rounded-xl"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label>Contact Number</Label>
                <Input
                  value={form.phone}
                  onChange={e => setForm(f => ({ ...f, phone: e.target.value.replace(/\D/g, '').slice(0, 10) }))}
                  className="rounded-xl"
                  inputMode="numeric"
                  maxLength={10}
                />
              </div>
              <div><Label>Email</Label><Input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} className="rounded-xl" /></div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label>Branch Login Email</Label>
                <Input
                  type="email"
                  value={loginForm.loginEmail}
                  onChange={e => setLoginForm((prev) => ({ ...prev, loginEmail: e.target.value }))}
                  className="rounded-xl"
                  placeholder="branch.admin@hospital.com"
                />
              </div>
              <div>
                <Label>{editBranch ? 'Branch Login Password (optional)' : 'Branch Login Password'}</Label>
                <Input
                  type="password"
                  value={loginForm.loginPassword}
                  onChange={e => setLoginForm((prev) => ({ ...prev, loginPassword: e.target.value }))}
                  className="rounded-xl"
                  placeholder={editBranch ? 'Leave blank to keep current password' : 'Minimum 6 characters'}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div><Label>Latitude</Label><Input type="number" value={form.latitude} onChange={e => setForm(f => ({ ...f, latitude: toNumber(e.target.value) }))} className="rounded-xl" /></div>
              <div><Label>Longitude</Label><Input type="number" value={form.longitude} onChange={e => setForm(f => ({ ...f, longitude: toNumber(e.target.value) }))} className="rounded-xl" /></div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label>Status</Label>
                <Select value={form.status} onValueChange={(value) => setForm((f) => ({ ...f, status: value as BranchStatus }))}>
                  <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div><Label>Opening Hours (Optional)</Label><Input value={form.openingHours} onChange={e => setForm(f => ({ ...f, openingHours: e.target.value }))} className="rounded-xl" /></div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div><Label>Branch Manager (Optional)</Label><Input value={form.branchManager} onChange={e => setForm(f => ({ ...f, branchManager: e.target.value }))} className="rounded-xl" /></div>
              <div>
                <Label>Emergency Contact (Optional)</Label>
                <Input
                  value={form.emergencyContact}
                  onChange={e => setForm(f => ({ ...f, emergencyContact: e.target.value.replace(/\D/g, '').slice(0, 10) }))}
                  className="rounded-xl"
                  inputMode="numeric"
                  maxLength={10}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" className="rounded-xl" onClick={closeForm}>Cancel</Button>
            <Button className="rounded-xl" onClick={handleSave}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!viewBranch} onOpenChange={() => setViewBranch(null)}>
        <DialogContent className="rounded-2xl">
          <DialogHeader><DialogTitle>Branch Details</DialogTitle></DialogHeader>
          <div className="space-y-2 text-sm">
            <p><span className="text-muted-foreground">Name:</span> {viewBranch?.name}</p>
            <p><span className="text-muted-foreground">Address:</span> {viewBranch?.address}, {viewBranch?.city}</p>
            <p><span className="text-muted-foreground">Contact:</span> {viewBranch?.phone}</p>
            <p><span className="text-muted-foreground">Email:</span> {viewBranch?.email || '-'}</p>
            <p><span className="text-muted-foreground">Coordinates:</span> {viewBranch?.latitude}, {viewBranch?.longitude}</p>
            <p><span className="text-muted-foreground">Status:</span> {viewBranch?.status}</p>
            <p><span className="text-muted-foreground">Manager:</span> {viewBranch?.branchManager || '-'}</p>
            <p><span className="text-muted-foreground">Emergency Contact:</span> {viewBranch?.emergencyContact || '-'}</p>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={() => setDeleteTarget(null)}
        title="Delete Branch"
        description={`Are you sure you want to delete ${deleteTarget?.name ?? 'this branch'}? This action cannot be undone.`}
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={handleDelete}
      />
    </div>
  );
}
