import { useEffect, useMemo, useState } from 'react';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { useToast } from '@/hooks/use-toast';
import { db } from '@/lib/firebase';
import { addDoc, collection, deleteDoc, doc, onSnapshot, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { Ban, CheckCircle2, Pencil, Plus, Search, Settings2, Trash2 } from 'lucide-react';
import type { HospitalResource, ResourceStatus } from '@/types';

const ALL_BRANCHES = 'all';
const ALL_STATUSES = 'all';

type ResourceForm = {
  id?: string;
  branchId: string;
  branchName: string;
  resourceKey: string;
  resourceType: string;
  total: number;
  available: number;
  occupied: number;
  status: ResourceStatus;
};

const DEFAULT_FORM: ResourceForm = {
  branchId: '',
  branchName: '',
  resourceKey: '',
  resourceType: '',
  total: 0,
  available: 0,
  occupied: 0,
  status: 'available',
};

const statusClasses: Record<ResourceStatus, string> = {
  available: 'bg-success/10 text-success border-success/20',
  limited: 'bg-warning/10 text-warning border-warning/20',
  unavailable: 'bg-destructive/10 text-destructive border-destructive/20',
  maintenance: 'bg-muted text-muted-foreground border-border',
};

const parseNum = (value: string) => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return parsed;
};

const toDateString = (value: unknown) => {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof value.toDate === 'function') {
    return (value.toDate() as Date).toISOString();
  }
  return '';
};

const normalizeResource = (id: string, data: Record<string, unknown>): HospitalResource => ({
  id,
  branchId: String(data.branchId ?? ''),
  branchName: String(data.branchName ?? ''),
  resourceKey: String(data.resourceKey ?? ''),
  resourceType: String(data.resourceType ?? ''),
  total: Number(data.total ?? 0),
  available: Number(data.available ?? 0),
  occupied: Number(data.occupied ?? 0),
  status: (String(data.status ?? 'available') as ResourceStatus),
  updatedAt: toDateString(data.updatedAt),
});

const getFirestoreErrorMessage = (error: unknown, fallback: string) => {
  const message = (typeof error === 'object' && error !== null && 'message' in error)
    ? String(error.message)
    : '';

  if (message.includes("Database '(default)' not found")) {
    return 'Firestore is not initialized. Create Firestore Database in Firebase Console.';
  }
  if (message.includes('ERR_BLOCKED_BY_CLIENT')) {
    return 'Request blocked by browser extension. Disable adblock/privacy extension for this site.';
  }
  if (message) return message;
  return fallback;
};

export default function AdminResources() {
  const { toast } = useToast();
  const [resources, setResources] = useState<HospitalResource[]>([]);
  const [allBranches, setAllBranches] = useState<Array<{ id: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [selectedBranch, setSelectedBranch] = useState(ALL_BRANCHES);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<ResourceStatus | typeof ALL_STATUSES>(ALL_STATUSES);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<ResourceForm>(DEFAULT_FORM);
  const [deleteTarget, setDeleteTarget] = useState<HospitalResource | null>(null);

  const branches = useMemo(() => {
    const map = new Map<string, string>();
    resources.forEach((item) => {
      if (item.branchId && item.branchName) {
        map.set(item.branchId, item.branchName);
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [resources]);

  useEffect(() => {
    const branchesRef = collection(db, 'branches');
    const unsubscribe = onSnapshot(branchesRef, (snapshot) => {
      const next = snapshot.docs.map((docItem) => {
        const data = docItem.data() as Record<string, unknown>;
        return { id: docItem.id, name: String(data.name ?? '') };
      }).filter((branch) => branch.name);
      setAllBranches(next);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const baseRef = collection(db, 'hospitalResources');
    const resourceQuery = selectedBranch === ALL_BRANCHES
      ? baseRef
      : query(baseRef, where('branchId', '==', selectedBranch));

    setLoading(true);
    const unsubscribe = onSnapshot(resourceQuery, (snapshot) => {
      const data = snapshot.docs.map((docItem) => normalizeResource(docItem.id, docItem.data()));
      setResources(data);
      setLoading(false);
    }, (error) => {
      setLoading(false);
      toast({
        title: 'Failed to load resources',
        description: getFirestoreErrorMessage(error, 'Please verify Firebase project setup and network access.'),
        variant: 'destructive',
      });
    });

    return () => unsubscribe();
  }, [selectedBranch, toast]);

  const filteredResources = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return resources
      .filter((item) => statusFilter === ALL_STATUSES || item.status === statusFilter)
      .filter((item) => {
        if (!q) return true;
        return (
          item.resourceType.toLowerCase().includes(q) ||
          item.branchName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.resourceType.localeCompare(b.resourceType));
  }, [resources, searchTerm, statusFilter]);

  const summary = useMemo(() => {
    const totals = {
      icu: 0,
      opd: 0,
      ambulances: 0,
      doctors: 0,
    };

    filteredResources.forEach((item) => {
      const type = item.resourceType.toLowerCase();
      if (type.includes('icu')) totals.icu += item.available;
      if (type.includes('opd')) totals.opd += item.available;
      if (type.includes('ambulance')) totals.ambulances += item.available;
      if (type.includes('doctor')) totals.doctors += item.available;
    });

    return totals;
  }, [filteredResources]);

  const openAdd = () => {
    const defaultBranch = allBranches[0];
    setForm({
      ...DEFAULT_FORM,
      branchId: defaultBranch?.id ?? '',
      branchName: defaultBranch?.name ?? '',
    });
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setForm(DEFAULT_FORM);
  };

  const openEdit = (resource: HospitalResource) => {
    setForm({
      id: resource.id,
      branchId: resource.branchId,
      branchName: resource.branchName,
      resourceKey: resource.resourceKey,
      resourceType: resource.resourceType,
      total: resource.total,
      available: resource.available,
      occupied: resource.occupied,
      status: resource.status,
    });
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!form.branchId || !form.branchName || !form.resourceType.trim()) {
      toast({ title: 'Branch and resource type are required', variant: 'destructive' });
      return;
    }
    if (form.total < form.available || form.total < form.occupied) {
      toast({ title: 'Total must be greater than counts', variant: 'destructive' });
      return;
    }
    if (form.available + form.occupied !== form.total) {
      toast({ title: 'Available + Occupied must equal Total', variant: 'destructive' });
      return;
    }

    const payload = {
      branchId: form.branchId,
      branchName: form.branchName,
      resourceKey: form.resourceKey || form.resourceType.toLowerCase().replace(/\s+/g, '_'),
      resourceType: form.resourceType.trim(),
      total: form.total,
      available: form.available,
      occupied: form.occupied,
      status: form.status,
      updatedAt: serverTimestamp(),
    };

    try {
      if (form.id) {
        await updateDoc(doc(db, 'hospitalResources', form.id), payload);
        toast({ title: 'Resource updated successfully' });
      } else {
        await addDoc(collection(db, 'hospitalResources'), payload);
        toast({ title: 'Resource added successfully' });
      }
      closeForm();
    } catch (error) {
      toast({
        title: 'Failed to save resource',
        description: getFirestoreErrorMessage(error, 'Please try again.'),
        variant: 'destructive',
      });
    }
  };

  const updateAmbulanceAvailability = async (resource: HospitalResource, mode: 'available' | 'unavailable') => {
    if (!resource.resourceType.toLowerCase().includes('ambulance')) return;
    const payload = mode === 'available'
      ? {
          available: resource.total,
          occupied: 0,
          status: 'available' as ResourceStatus,
          updatedAt: serverTimestamp(),
        }
      : {
          available: 0,
          occupied: resource.total,
          status: 'unavailable' as ResourceStatus,
          updatedAt: serverTimestamp(),
        };

    try {
      await updateDoc(doc(db, 'hospitalResources', resource.id), payload);
      toast({ title: mode === 'available' ? 'Ambulance marked available' : 'Ambulance marked unavailable' });
    } catch (error) {
      toast({
        title: 'Failed to update ambulance status',
        description: getFirestoreErrorMessage(error, 'Please try again.'),
        variant: 'destructive',
      });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteDoc(doc(db, 'hospitalResources', deleteTarget.id));
      toast({ title: 'Resource deleted successfully' });
      setDeleteTarget(null);
    } catch (error) {
      toast({
        title: 'Failed to delete resource',
        description: getFirestoreErrorMessage(error, 'Please try again.'),
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="space-y-6 animate-in-up">
      <PageHeader title="Resource Management" description="Monitor and update hospital resources by branch">
        <Button className="rounded-xl gap-2" onClick={openAdd}>
          <Plus className="h-4 w-4" />
          Add Resource
        </Button>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="rounded-2xl">
          <CardHeader className="pb-3"><CardTitle className="text-sm font-medium">Available ICU Beds</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold">{summary.icu}</p></CardContent>
        </Card>
        <Card className="rounded-2xl">
          <CardHeader className="pb-3"><CardTitle className="text-sm font-medium">Available OPD Beds</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold">{summary.opd}</p></CardContent>
        </Card>
        <Card className="rounded-2xl">
          <CardHeader className="pb-3"><CardTitle className="text-sm font-medium">Ambulances Available</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold">{summary.ambulances}</p></CardContent>
        </Card>
        <Card className="rounded-2xl">
          <CardHeader className="pb-3"><CardTitle className="text-sm font-medium">Doctors On Duty</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold">{summary.doctors}</p></CardContent>
        </Card>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <Select value={selectedBranch} onValueChange={setSelectedBranch}>
          <SelectTrigger className="rounded-xl">
            <SelectValue placeholder="Select Hospital Branch" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_BRANCHES}>All Branches</SelectItem>
            {branches.map((branch) => (
              <SelectItem key={branch.id} value={branch.id}>{branch.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="relative">
          <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Search resources"
            className="rounded-xl pl-9"
          />
        </div>

        <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as ResourceStatus | typeof ALL_STATUSES)}>
          <SelectTrigger className="rounded-xl">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_STATUSES}>All Statuses</SelectItem>
            <SelectItem value="available">Available</SelectItem>
            <SelectItem value="limited">Limited</SelectItem>
            <SelectItem value="unavailable">Unavailable</SelectItem>
            <SelectItem value="maintenance">Maintenance</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-2xl border bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Resource Type</TableHead>
              <TableHead>Total</TableHead>
              <TableHead>Available</TableHead>
              <TableHead>Occupied</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Branch</TableHead>
              <TableHead>Last Updated</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && (
              <TableRow>
                <TableCell colSpan={8} className="text-center text-muted-foreground py-10">Loading resources...</TableCell>
              </TableRow>
            )}

            {!loading && filteredResources.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="text-center text-muted-foreground py-10">No resources found.</TableCell>
              </TableRow>
            )}

            {!loading && filteredResources.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="font-medium">{item.resourceType}</TableCell>
                <TableCell>{item.total}</TableCell>
                <TableCell>{item.available}</TableCell>
                <TableCell>{item.occupied}</TableCell>
                <TableCell>
                  <Badge variant="outline" className={`rounded-full capitalize ${statusClasses[item.status] ?? ''}`}>
                    {item.status}
                  </Badge>
                </TableCell>
                <TableCell>{item.branchName}</TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {item.updatedAt ? new Date(item.updatedAt).toLocaleString() : '-'}
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <Button size="icon" variant="outline" className="h-8 w-8 rounded-lg" onClick={() => openEdit(item)} title="Edit resource">
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    {item.resourceType.toLowerCase().includes('ambulance') && (
                      <Select onValueChange={(value) => updateAmbulanceAvailability(item, value as 'available' | 'unavailable')}>
                        <SelectTrigger className="h-8 w-8 rounded-lg p-0 justify-center" title="Update ambulance availability">
                          <Settings2 className="h-3.5 w-3.5" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="available">
                            <div className="flex items-center gap-2">
                              <CheckCircle2 className="h-4 w-4 text-success" />
                              <span>Available</span>
                            </div>
                          </SelectItem>
                          <SelectItem value="unavailable">
                            <div className="flex items-center gap-2">
                              <Ban className="h-4 w-4 text-destructive" />
                              <span>Unavailable</span>
                            </div>
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                    <Button size="icon" variant="outline" className="h-8 w-8 rounded-lg text-destructive" onClick={() => setDeleteTarget(item)} title="Delete resource">
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={showForm} onOpenChange={(open) => { if (!open) closeForm(); else setShowForm(true); }}>
        <DialogContent className="rounded-2xl">
          <DialogHeader>
            <DialogTitle>{form.id ? 'Edit Resource' : 'Add Resource'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Branch</Label>
                <Select
                  value={form.branchId}
                  onValueChange={(branchId) => {
                    const selected = allBranches.find((branch) => branch.id === branchId);
                    setForm((prev) => ({
                      ...prev,
                      branchId,
                      branchName: selected?.name ?? '',
                    }));
                  }}
                >
                  <SelectTrigger className="rounded-xl"><SelectValue placeholder="Select branch" /></SelectTrigger>
                  <SelectContent>
                    {allBranches.map((branch) => (
                      <SelectItem key={branch.id} value={branch.id}>{branch.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Resource Type</Label>
                <Input value={form.resourceType} onChange={(event) => setForm((prev) => ({ ...prev, resourceType: event.target.value }))} className="rounded-xl" />
              </div>
              <div>
                <Label>Resource Key</Label>
                <Input value={form.resourceKey} onChange={(event) => setForm((prev) => ({ ...prev, resourceKey: event.target.value }))} className="rounded-xl" placeholder="icu_beds" />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label>Total Count</Label>
                <Input type="number" value={form.total} onChange={(event) => setForm((prev) => ({ ...prev, total: parseNum(event.target.value) }))} className="rounded-xl" />
              </div>
              <div>
                <Label>Available</Label>
                <Input type="number" value={form.available} onChange={(event) => setForm((prev) => ({ ...prev, available: parseNum(event.target.value) }))} className="rounded-xl" />
              </div>
              <div>
                <Label>Occupied</Label>
                <Input type="number" value={form.occupied} onChange={(event) => setForm((prev) => ({ ...prev, occupied: parseNum(event.target.value) }))} className="rounded-xl" />
              </div>
            </div>
            <div>
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(value) => setForm((prev) => ({ ...prev, status: value as ResourceStatus }))}>
                <SelectTrigger className="rounded-xl">
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="available">Available</SelectItem>
                  <SelectItem value="limited">Limited</SelectItem>
                  <SelectItem value="unavailable">Unavailable</SelectItem>
                  <SelectItem value="maintenance">Maintenance</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" className="rounded-xl" onClick={closeForm}>Cancel</Button>
            <Button className="rounded-xl" onClick={handleSave}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={() => setDeleteTarget(null)}
        title="Delete Resource"
        description={`Are you sure you want to delete ${deleteTarget?.resourceType ?? 'this resource'}? This action cannot be undone.`}
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={handleDelete}
      />
    </div>
  );
}
