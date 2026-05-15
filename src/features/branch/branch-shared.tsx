import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { useAuth } from '@/app/providers/AuthProvider';
import { db } from '@/lib/firebase';

export function useBranchMeta() {
  const { user } = useAuth();
  const [branchName, setBranchName] = useState<string>(user?.branchName ?? '');
  const branchId = user?.branchId ?? '';

  useEffect(() => {
    if (!branchId) return;
    const unsub = onSnapshot(doc(db, 'branches', branchId), (snapshot) => {
      if (!snapshot.exists()) return;
      const data = snapshot.data() as Record<string, unknown>;
      setBranchName(String(data.name ?? user?.branchName ?? 'Branch'));
    });
    return () => unsub();
  }, [branchId, user?.branchName]);

  return { branchId, branchName };
}

export function BranchMissingCard() {
  return (
    <Card className="rounded-2xl border-destructive/30 bg-destructive/5">
      <CardContent className="pt-6 text-sm text-destructive">
        This account is not linked to a branch. Add `branchId` to the user record to access branch operations.
      </CardContent>
    </Card>
  );
}

export function BranchPageHeader({ title, branchName, branchId }: { title: string; branchName: string; branchId: string }) {
  return (
    <PageHeader
      title={title}
      description={`Branch: ${branchName || branchId}`}
    />
  );
}

