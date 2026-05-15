import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Heart, Loader2, ArrowLeft } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export default function ForgotPasswordPage() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    await new Promise(r => setTimeout(r, 1000));
    setLoading(false);
    setSent(true);
    toast({ title: 'Reset link sent!', description: 'Check your email for instructions.' });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4 pb-36 md:pb-4">
      <div className="w-full max-w-md animate-in-up">
        <div className="text-center mb-8">
          <Heart className="h-8 w-8 text-primary mx-auto mb-4" />
          <h1 className="text-2xl font-bold">Reset Password</h1>
          <p className="text-muted-foreground mt-1">Enter your email to receive a reset link</p>
        </div>

        <div className="rounded-2xl border bg-card p-6 shadow-sm">
          {sent ? (
            <div className="text-center py-4">
              <p className="text-sm text-muted-foreground">A password reset link has been sent to your email.</p>
              <Link to="/login" className="inline-flex items-center gap-1 text-sm text-primary hover:underline mt-4">
                <ArrowLeft className="h-3 w-3" /> Back to login
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label>Email</Label>
                <Input type="email" placeholder="you@example.com" className="rounded-xl" required />
              </div>
              <Button type="submit" className="w-full rounded-xl" disabled={loading}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Send Reset Link
              </Button>
              <Link to="/login" className="flex items-center justify-center gap-1 text-sm text-muted-foreground hover:text-foreground">
                <ArrowLeft className="h-3 w-3" /> Back to login
              </Link>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
