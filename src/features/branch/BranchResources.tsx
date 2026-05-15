import { useEffect, useState } from 'react';
import { doc, onSnapshot, updateDoc, serverTimestamp } from 'firebase/firestore';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { db } from '@/lib/firebase';
import { BranchMissingCard, BranchPageHeader, useBranchMeta } from './branch-shared';

type BranchResourceAggregate = {
  icuTotal: number;
  icuAvailable: number;
  opdTotal: number;
  opdAvailable: number;
  ambulancesTotal: number;
  ambulancesAvailable: number;
};

const EMPTY_RESOURCE_AGGREGATE: BranchResourceAggregate = {
  icuTotal: 0,
  icuAvailable: 0,
  opdTotal: 0,
  opdAvailable: 0,
  ambulancesTotal: 0,
  ambulancesAvailable: 0,
};

const toNum = (value: unknown) => {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
};

export default function BranchResources() {
  const { toast } = useToast();
  const { branchId, branchName } = useBranchMeta();
  const [saving, setSaving] = useState(false);
  const [totals, setTotals] = useState<BranchResourceAggregate>(EMPTY_RESOURCE_AGGREGATE);
  const [form, setForm] = useState<BranchResourceAggregate>(EMPTY_RESOURCE_AGGREGATE);

  useEffect(() => {
    if (!branchId) return;
    const unsub = onSnapshot(doc(db, 'hospitalResources', `branch_${branchId}`), (snapshot) => {
      if (!snapshot.exists()) {
        setTotals(EMPTY_RESOURCE_AGGREGATE);
        setForm(EMPTY_RESOURCE_AGGREGATE);
        return;
      }
      const d = snapshot.data() as Record<string, unknown>;
      const next = {
        icuTotal: toNum(d.icuTotal),
        icuAvailable: toNum(d.icuAvailable),
        opdTotal: toNum(d.opdTotal),
        opdAvailable: toNum(d.opdAvailable),
        ambulancesTotal: toNum(d.ambulancesTotal),
        ambulancesAvailable: toNum(d.ambulancesAvailable),
      } satisfies BranchResourceAggregate;
      setTotals(next);
      setForm(next);
    });
    return () => unsub();
  }, [branchId]);

  const save = async () => {
    if (!branchId) return;
    if (
      form.icuAvailable > form.icuTotal ||
      form.opdAvailable > form.opdTotal ||
      form.ambulancesAvailable > form.ambulancesTotal
    ) {
      toast({ title: 'Available counts cannot be greater than totals', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      await updateDoc(doc(db, 'hospitalResources', `branch_${branchId}`), {
        ...form,
        updatedAt: serverTimestamp(),
      });
      toast({ title: 'Resources updated' });
    } catch {
      toast({ title: 'Failed to update resources', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-in-up">
      <BranchPageHeader title="Branch Resources" branchName={branchName} branchId={branchId} />
      {!branchId ? <BranchMissingCard /> : (
        <Card className="rounded-2xl border">
          <CardContent className="pt-6 space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label>ICU available / total</Label>
                <div className="mt-1 flex gap-2">
                  <Input type="number" min={0} value={form.icuAvailable} onChange={(e) => setForm((prev) => ({ ...prev, icuAvailable: toNum(e.target.value) }))} className="rounded-xl" />
                  <Input type="number" value={totals.icuTotal} disabled className="rounded-xl" />
                </div>
              </div>
              <div>
                <Label>OPD available / total</Label>
                <div className="mt-1 flex gap-2">
                  <Input type="number" min={0} value={form.opdAvailable} onChange={(e) => setForm((prev) => ({ ...prev, opdAvailable: toNum(e.target.value) }))} className="rounded-xl" />
                  <Input type="number" value={totals.opdTotal} disabled className="rounded-xl" />
                </div>
              </div>
              <div>
                <Label>Ambulances available / total</Label>
                <div className="mt-1 flex gap-2">
                  <Input type="number" min={0} value={form.ambulancesAvailable} onChange={(e) => setForm((prev) => ({ ...prev, ambulancesAvailable: toNum(e.target.value) }))} className="rounded-xl" />
                  <Input type="number" value={totals.ambulancesTotal} disabled className="rounded-xl" />
                </div>
              </div>
            </div>
            <div className="flex justify-end">
              <Button className="rounded-xl" onClick={() => void save()} disabled={saving}>
                {saving ? 'Saving...' : 'Save Resources'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

