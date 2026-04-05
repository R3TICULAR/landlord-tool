import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/lib/auth';

export default function RegisterLandlord() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }

    setLoading(true);
    try {
      await register({ email, password, name, role: 'landlord' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  };
  return (
    <div className="flex min-h-screen bg-background font-body text-on-background">
      {/* Left Panel */}
      <div className="hidden lg:flex lg:w-2/5 xl:w-1/3 flex-col justify-between p-12 bg-gradient-to-br from-primary via-primary-container to-secondary overflow-hidden relative">
        <div className="relative z-10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-surface-container-lowest rounded-xl flex items-center justify-center shadow-lg">
              <span className="material-symbols-outlined text-primary text-2xl" style={{ fontVariationSettings: "'FILL' 1" }}>domain</span>
            </div>
            <span className="font-headline font-black text-3xl tracking-tight text-white">RentFlow</span>
          </div>
        </div>
        <div className="relative z-10 max-w-sm">
          <h1 className="font-headline text-5xl font-extrabold text-white leading-tight mb-6">Start collecting rent effortlessly.</h1>
          <p className="text-on-primary-container text-lg leading-relaxed">Create your free account in 30 seconds. Add your properties and bank details later from your dashboard.</p>
        </div>
        <div className="relative z-10 flex gap-8">
          <div className="flex flex-col">
            <span className="text-white font-headline text-xl font-bold">10k+</span>
            <span className="text-on-primary-container text-xs font-medium uppercase tracking-widest">Active Landlords</span>
          </div>
          <div className="flex flex-col">
            <span className="text-white font-headline text-xl font-bold">Free</span>
            <span className="text-on-primary-container text-xs font-medium uppercase tracking-widest">To Get Started</span>
          </div>
        </div>
        <div className="absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-white/5 blur-3xl" />
      </div>

      {/* Right Panel — simplified registration */}
      <div className="flex-1 flex flex-col bg-surface overflow-y-auto">
        <main className="max-w-md mx-auto w-full px-8 py-16 lg:py-32 flex flex-col justify-center flex-1">
          <div className="mb-10">
            <div className="lg:hidden mb-8">
              <span className="font-headline font-black text-2xl text-primary tracking-tight">RentFlow</span>
            </div>
            <h2 className="font-headline text-3xl font-extrabold text-on-surface mb-3 tracking-tight">Create your account</h2>
            <p className="text-on-surface-variant font-medium">Get started for free. No credit card required.</p>
          </div>

          <form className="space-y-6" onSubmit={handleSubmit}>
            {error && (
              <div className="p-3 bg-error-container text-on-error-container rounded-lg text-sm font-medium">{error}</div>
            )}
            <div className="space-y-1.5">
              <label className="block text-sm font-semibold text-on-surface ml-1" htmlFor="fullname">Full Name</label>
              <input className="w-full px-4 py-3.5 bg-surface-container-lowest border-0 border-b-2 border-primary-fixed focus:ring-0 focus:border-primary rounded-xl transition-all placeholder:text-outline/50" id="fullname" placeholder="Sarah Mitchell" type="text" value={name} onChange={(e) => setName(e.target.value)} />
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-semibold text-on-surface ml-1" htmlFor="reg-email">Email Address</label>
              <input className="w-full px-4 py-3.5 bg-surface-container-lowest border-0 border-b-2 border-primary-fixed focus:ring-0 focus:border-primary rounded-xl transition-all placeholder:text-outline/50" id="reg-email" placeholder="sarah@company.com" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-semibold text-on-surface ml-1" htmlFor="reg-password">Password</label>
              <input className="w-full px-4 py-3.5 bg-surface-container-lowest border-0 border-b-2 border-primary-fixed focus:ring-0 focus:border-primary rounded-xl transition-all" id="reg-password" placeholder="Min. 8 characters" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-semibold text-on-surface ml-1" htmlFor="confirm-password">Confirm Password</label>
              <input className="w-full px-4 py-3.5 bg-surface-container-lowest border-0 border-b-2 border-primary-fixed focus:ring-0 focus:border-primary rounded-xl transition-all" id="confirm-password" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
            </div>

            <div className="pt-4">
              <button className="w-full py-4 bg-gradient-to-r from-primary to-primary-container text-white font-headline font-extrabold rounded-xl shadow-lg shadow-primary/20 hover:shadow-xl active:scale-[0.98] transition-all disabled:opacity-60" type="submit" disabled={loading}>
                {loading ? 'Creating account...' : 'Create Free Account'}
              </button>
            </div>
          </form>

          {/* Trust signals */}
          <div className="mt-8 p-4 bg-surface-container-low rounded-xl flex items-start gap-3">
            <span className="material-symbols-outlined text-primary text-xl mt-0.5" style={{ fontVariationSettings: "'FILL' 1" }}>verified_user</span>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              You&apos;ll add your identity verification and bank details from your dashboard. Payouts are enabled once verification is complete.
            </p>
          </div>

          <p className="mt-8 text-center text-sm font-medium text-on-surface-variant">
            Already have an account? <Link className="text-primary font-bold hover:underline underline-offset-4" to="/login">Sign in</Link>
          </p>

          <footer className="mt-16 pt-8 border-t border-surface-container-high flex justify-between items-center text-xs text-outline">
            <p>&copy; 2025 RentFlow Inc.</p>
            <div className="flex gap-4">
              <a className="hover:text-primary transition-colors" href="#">Privacy</a>
              <a className="hover:text-primary transition-colors" href="#">Terms</a>
            </div>
          </footer>
        </main>
      </div>
    </div>
  );
}
