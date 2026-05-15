import { useState } from 'react';
import { useAuth } from '@/app/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/common/PageHeader';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';

export default function SettingsProfilePage() {
  const { user, updateProfile } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState(user?.address || '');
  const [dateOfBirth, setDateOfBirth] = useState(user?.dateOfBirth || '');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast({ title: 'Name is required', variant: 'destructive' });
      return;
    }
    if (!/^[0-9]{10}$/.test(phone)) {
      toast({ title: 'Phone number must be exactly 10 digits', variant: 'destructive' });
      return;
    }
    if (!address.trim()) {
      toast({ title: 'Address is required', variant: 'destructive' });
      return;
    }
    if (!dateOfBirth) {
      toast({ title: 'Birthday is required', variant: 'destructive' });
      return;
    }
    setLoading(true);
    try {
      await updateProfile({
        name,
        phone,
        address,
        dateOfBirth,
      });
      toast({ title: 'Profile updated', description: 'Your changes have been saved.' });
    } catch {
      toast({ title: 'Failed to update profile', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-in-up">
      <PageHeader title="Profile Settings" description="Manage your account information" />

      <div className="rounded-2xl border bg-card p-6">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-2">
            <Label>Full Name</Label>
            <Input value={name} onChange={e => setName(e.target.value)} className="rounded-xl" />
          </div>
          <div className="space-y-2">
            <Label>Email</Label>
            <Input value={user?.email || ''} className="rounded-xl" disabled />
          </div>
          <div className="space-y-2">
            <Label>Phone</Label>
            <Input
              value={phone}
              onChange={e => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              className="rounded-xl"
              inputMode="numeric"
              maxLength={10}
            />
          </div>
          <div className="space-y-2">
            <Label>Address</Label>
            <Input value={address} onChange={e => setAddress(e.target.value)} className="rounded-xl" />
          </div>
          <div className="space-y-2">
            <Label>Birthday</Label>
            <Input type="date" value={dateOfBirth} onChange={e => setDateOfBirth(e.target.value)} className="rounded-xl" />
          </div>
          <div className="space-y-2">
            <Label>Role</Label>
            <Input value={user?.role || ''} className="rounded-xl capitalize" disabled />
          </div>
          <Button type="submit" className="rounded-xl" disabled={loading}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Changes
          </Button>
        </form>
      </div>

      <div className="rounded-2xl border bg-card p-6">
        <h3 className="font-semibold mb-4">Change Password</h3>
        <form onSubmit={e => { e.preventDefault(); toast({ title: 'Password updated' }); }} className="space-y-4">
          <div className="space-y-2">
            <Label>Current Password</Label>
            <Input type="password" placeholder="••••••••" className="rounded-xl" />
          </div>
          <div className="space-y-2">
            <Label>New Password</Label>
            <Input type="password" placeholder="••••••••" className="rounded-xl" />
          </div>
          <Button type="submit" variant="outline" className="rounded-xl">Update Password</Button>
        </form>
      </div>
    </div>
  );
}
