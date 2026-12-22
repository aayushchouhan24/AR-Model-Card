import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Loader2 } from 'lucide-react';
import { useAuthStore } from '../../stores/auth.store';
import { apiError } from '../../api/client';
import { Input } from '../../components/ui/input';
import { Button } from '../../components/ui/button';
import { Label } from '../../components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';

/** /login and /signup. */
export default function LoginPage({ mode }: { mode: 'login' | 'signup' }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const { login, signup } = useAuthStore();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/dashboard';
  const isSignup = mode === 'signup';

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (isSignup) await signup(email, password, name);
      else await login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      toast.error(apiError(err, isSignup ? 'Could not create the account' : 'Wrong email or password'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4 relative overflow-hidden">
      <div className="speed-lines absolute inset-0 pointer-events-none" />
      <div className="w-full max-w-md relative z-10">
        <Card className="shadow-2xl">
          <CardHeader className="text-center space-y-2 pb-6">
            <CardTitle className="manga-logo text-4xl"><Link to="/">AR <span>Studio</span></Link></CardTitle>
            <CardDescription>{isSignup ? 'Create a free account: 3 AR experiences, no card needed.' : 'Sign in to manage your AR experiences.'}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={submit} className="space-y-5">
              {isSignup && (
                <div className="space-y-2">
                  <Label htmlFor="name">Name</Label>
                  <Input id="name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} autoComplete="name" />
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus autoComplete="email" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input id="password" type="password" value={password} minLength={isSignup ? 8 : undefined} onChange={(e) => setPassword(e.target.value)} required
                  autoComplete={isSignup ? 'new-password' : 'current-password'} />
                {isSignup && <p className="text-[11px] text-zinc-500">At least 8 characters.</p>}
              </div>
              <Button type="submit" disabled={busy} className="w-full" size="lg">
                {busy && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                {isSignup ? 'Create account' : 'Sign in'}
              </Button>
              <p className="text-center text-sm text-zinc-400">
                {isSignup ? <>Have an account? <Link className="underline" to="/login">Sign in</Link></> : <>New here? <Link className="underline" to="/signup">Create a free account</Link></>}
              </p>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
