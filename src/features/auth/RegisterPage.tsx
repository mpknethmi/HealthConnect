import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Heart, Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/app/providers/AuthProvider';

export default function RegisterPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { register } = useAuth();
  const [loading, setLoading] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');

  const passwordScore = [
    password.length >= 8,
    /[A-Z]/.test(password),
    /[0-9]/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ].filter(Boolean).length;
  const passwordLabel = passwordScore <= 1 ? 'Weak' : passwordScore <= 3 ? 'Medium' : 'Strong';
  const passwordColor = passwordScore <= 1 ? 'bg-destructive' : passwordScore <= 3 ? 'bg-warning' : 'bg-success';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[0-9]{10}$/.test(phone)) {
      toast({ title: 'Invalid phone', description: 'Phone number must be exactly 10 digits.', variant: 'destructive' });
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
      await register(fullName, email, password, 'outpatient', {
        phone,
        address,
        dateOfBirth,
      });
      toast({ title: 'Account created!', description: 'You are now signed in.' });
      navigate('/patient/dashboard');
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unable to create account. Please try again.';
      toast({ title: 'Registration failed', description: message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4 pb-36 md:pb-4">
      <div className="w-full max-w-md animate-in-up">
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 mb-4">
            <Heart className="h-8 w-8 text-primary" />
            <span className="text-2xl font-bold">HealthConnect</span>
          </div>
          <p className="text-muted-foreground">Create your account</p>
        </div>

        <div className="rounded-2xl border bg-card p-6 shadow-sm">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>Full Name</Label>
              <Input placeholder="John Doe" className="rounded-xl" value={fullName} onChange={e => setFullName(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label>Email</Label>
              <Input type="email" placeholder="you@example.com" className="rounded-xl" value={email} onChange={e => setEmail(e.target.value)} required />
              {email.length > 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && (
                <p className="text-xs text-destructive">Please enter a valid email address.</p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Password</Label>
              <Input type="password" placeholder="••••••••" className="rounded-xl" value={password} onChange={e => setPassword(e.target.value)} required />
              {password.length > 0 && (
                <div className="space-y-1">
                  <div className="h-1.5 rounded-full bg-muted">
                    <div className={`h-full rounded-full transition-all ${passwordColor}`} style={{ width: `${(passwordScore / 4) * 100}%` }} />
                  </div>
                  <p className="text-xs text-muted-foreground">Strength: {passwordLabel}</p>
                </div>
              )}
            </div>
            <div className="space-y-2">
              <Label>Phone Number</Label>
              <Input
                placeholder="0712345678"
                className="rounded-xl"
                value={phone}
                onChange={e => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                inputMode="numeric"
                maxLength={10}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Address</Label>
              <Input
                placeholder="No 12, Main Street, Colombo"
                className="rounded-xl"
                value={address}
                onChange={e => setAddress(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Birthday</Label>
              <Input
                type="date"
                className="rounded-xl"
                value={dateOfBirth}
                onChange={e => setDateOfBirth(e.target.value)}
                required
              />
            </div>
            <Button type="submit" className="w-full rounded-xl" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create Account
            </Button>
          </form>
        </div>

        <p className="text-center text-sm text-muted-foreground mt-6">
          Already have an account? <Link to="/login" className="text-primary hover:underline font-medium">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
