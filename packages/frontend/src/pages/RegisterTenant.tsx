import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/lib/auth';

export default function RegisterTenant() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [dob, setDob] = useState('');
  const [address, setAddress] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password !== confirmPassword) { setError('Passwords do not match'); return; }
    if (password.length < 8) { setError('Password must be at least 8 characters'); return; }

    setLoading(true);
    try {
      await register({ email, password, name, role: 'tenant', dateOfBirth: dob, address, inviteCode: inviteCode || undefined });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen flex-col md:flex-row bg-background text-on-background antialiased">
      {/* Left Panel */}
      <section className="relative hidden md:flex md:w-2/5 lg:w-5/12 bg-primary overflow-hidden flex-col justify-between p-12 lg:p-16">
        <div className="absolute inset-0 z-0 opacity-40">
          <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-primary-container blur-3xl" />
          <div className="absolute bottom-0 right-0 w-full h-full bg-gradient-to-tr from-primary to-transparent" />
        </div>
        <div className="relative z-10">
          <div className="mb-24">
            <span className="text-3xl font-extrabold tracking-tighter text-white font-headline">RentFlow</span>
          </div>
          <div className="space-y-6">
            <h1 className="text-5xl lg:text-6xl font-extrabold text-white leading-tight font-headline tracking-tight">Pay rent the modern way.</h1>
            <p className="text-on-primary-container text-lg max-w-sm leading-relaxed opacity-90">Join the next generation of seamless living. RentFlow streamlines your relationship with your property and your landlord.</p>
          </div>
        </div>
        <div className="relative z-10 mt-auto">
          <div className="aspect-video w-full rounded-xl overflow-hidden shadow-2xl border border-white/10">
            <img className="w-full h-full object-cover" alt="Modern apartment interior" src="https://lh3.googleusercontent.com/aida-public/AB6AXuCqJrwReWWcwzLIH3qLeXnAH4t__7dvZ8m7ZIVl9-5k3zhIAQVTawJxkYPG5kgT9rVPvQsIWawg3WK7xDfDyXCLL356TOerqGbXTKr1MzGR5bso3gjRJ4A8ZNHCD-UXN_8r74pzSDaRq_MZtOwFe2utsL9f9VDZi1IzB1NY21M6yI3yUmdnaAYNY1E_nXQhWvO5GtxGy79FHo1zlkCXCkRQ2_8axTsAQ_kcPcBTcAyJZWaegUJtAgZO5QWNB1E9XpPlxm8pyYhzW1sO" />
          </div>
          <div className="mt-8 flex gap-4 items-center">
            <div className="flex -space-x-2">
              <div className="h-8 w-8 rounded-full border-2 border-primary overflow-hidden">
                <img className="h-full w-full object-cover" alt="Tenant" src="https://lh3.googleusercontent.com/aida-public/AB6AXuCijK2BliWHOgA0mpx1ap1URVfs44rAMJ7kr2HYKSsvkUHJitDayTlGhZIjG-IG9ZV0sf-cZN_1HVLHZX93KUPdotQsMA19Z7z_9uhpI1Gt3-0CIN-Gy8n7U_3R5XpAj0xToatUyrpLbw0H386XCStKoFstijsCRGH8dV3uM8P386cUXQCG81YiAUuf3__0wYUznc1Q6etIo-QefxC0ngdGS9_gjvCsRKwiLcl2w_XlfrfEKzTuQmUsA6NjHPatag4_g8BO9cUMyhES" />
              </div>
              <div className="h-8 w-8 rounded-full border-2 border-primary overflow-hidden">
                <img className="h-full w-full object-cover" alt="Tenant" src="https://lh3.googleusercontent.com/aida-public/AB6AXuAEVBSiGnbNcrurs4cbqbx7J5sYvcj1KQCt175PiE-xvzNCBSQbxLtmG1l4pCwViTvy7zyYSR1JnobFxgXSxYBA5apnA5f0YAZSezHT5wk50VaV6XUd_EvFUr_PDq6D0VV9Sv8yT8k055d8l2YEkSMBWUJ3NZ30QxzNbczL94_UW1eWiTrrSXlH2lh5aqXQJfMz7oA2rB7-xJt9udnhnWEmbbIKeOkS6qYhHj3Rsm75DNHLm3NFh3xOzWjAU-rD8d43FyIfEvmEkwtY" />
              </div>
            </div>
            <span className="text-sm text-white/80 font-medium">Joined by 12,000+ tenants this month</span>
          </div>
        </div>
      </section>

      {/* Right Panel */}
      <section className="flex-1 bg-surface flex items-center justify-center p-6 md:p-12 lg:p-24 overflow-y-auto">
        <div className="w-full max-w-xl">
          <div className="md:hidden mb-12">
            <span className="text-2xl font-bold tracking-tighter text-primary font-headline">RentFlow</span>
          </div>
          <div className="mb-12">
            <h2 className="text-3xl font-bold text-on-surface font-headline mb-2">Create Tenant Account</h2>
            <p className="text-on-surface-variant font-medium">Complete your profile to start managing your payments.</p>
          </div>

          <form className="space-y-12" onSubmit={handleSubmit}>
            {error && (
              <div className="p-3 bg-error-container text-on-error-container rounded-lg text-sm font-medium">{error}</div>
            )}
            {/* Section 1: Personal Information */}
            <div className="space-y-6">
              <div className="flex items-center gap-3 mb-2">
                <span className="h-8 w-8 flex items-center justify-center bg-primary-fixed text-on-primary-fixed rounded-lg font-bold text-xs">01</span>
                <h3 className="text-lg font-bold font-headline text-on-surface">Personal Information</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase tracking-wider text-outline block">Full Name</label>
                  <input className="w-full px-4 py-3 rounded-lg bg-surface-container-lowest border-0 border-b-2 border-primary-fixed focus:border-primary focus:ring-0 transition-all placeholder:text-outline-variant text-on-surface" placeholder="Alex Rivera" type="text" value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase tracking-wider text-outline block">Email Address</label>
                  <input className="w-full px-4 py-3 rounded-lg bg-surface-container-lowest border-0 border-b-2 border-primary-fixed focus:border-primary focus:ring-0 transition-all placeholder:text-outline-variant text-on-surface" placeholder="alex@example.com" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase tracking-wider text-outline block">Date of Birth</label>
                  <input className="w-full px-4 py-3 rounded-lg bg-surface-container-lowest border-0 border-b-2 border-primary-fixed focus:border-primary focus:ring-0 transition-all text-on-surface" type="date" value={dob} onChange={(e) => setDob(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase tracking-wider text-outline block">Current Address</label>
                  <input className="w-full px-4 py-3 rounded-lg bg-surface-container-lowest border-0 border-b-2 border-primary-fixed focus:border-primary focus:ring-0 transition-all placeholder:text-outline-variant text-on-surface" placeholder="123 Urban Ave, Apt 4" type="text" value={address} onChange={(e) => setAddress(e.target.value)} />
                </div>
              </div>
            </div>

            {/* Section 2: Invite Code */}
            <div className="p-8 rounded-2xl bg-surface-container-low border border-outline-variant/10 relative overflow-hidden">
              <div className="relative z-10">
                <div className="flex items-center gap-3 mb-4">
                  <span className="h-8 w-8 flex items-center justify-center bg-tertiary-fixed text-on-tertiary-fixed rounded-lg font-bold text-xs">02</span>
                  <h3 className="text-lg font-bold font-headline text-on-surface">Your Invite Code</h3>
                </div>
                <p className="text-sm text-on-surface-variant mb-6 leading-relaxed">Enter the invite code provided by your landlord to connect to your property. This allows us to sync your lease details automatically.</p>
                <div className="relative group">
                  <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-outline group-focus-within:text-primary transition-colors">lock</span>
                  <input className="w-full pl-12 pr-4 py-4 rounded-xl bg-surface-container-lowest border-0 border-b-2 border-tertiary-fixed focus:border-primary focus:ring-0 transition-all text-xl font-bold tracking-widest uppercase placeholder:text-outline-variant text-on-surface" placeholder="RF-XXXX-XXXX" type="text" value={inviteCode} onChange={(e) => setInviteCode(e.target.value)} />
                </div>
              </div>
              <div className="absolute -right-12 -bottom-12 w-32 h-32 bg-primary/5 rounded-full blur-2xl" />
            </div>

            {/* Section 3: Set Password */}
            <div className="space-y-6">
              <div className="flex items-center gap-3 mb-2">
                <span className="h-8 w-8 flex items-center justify-center bg-primary-fixed text-on-primary-fixed rounded-lg font-bold text-xs">03</span>
                <h3 className="text-lg font-bold font-headline text-on-surface">Set Password</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase tracking-wider text-outline block">Password</label>
                  <input className="w-full px-4 py-3 rounded-lg bg-surface-container-lowest border-0 border-b-2 border-primary-fixed focus:border-primary focus:ring-0 transition-all placeholder:text-outline-variant text-on-surface" placeholder="••••••••" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase tracking-wider text-outline block">Confirm Password</label>
                  <input className="w-full px-4 py-3 rounded-lg bg-surface-container-lowest border-0 border-b-2 border-primary-fixed focus:border-primary focus:ring-0 transition-all placeholder:text-outline-variant text-on-surface" placeholder="••••••••" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="pt-6 space-y-6">
              <button className="w-full py-4 rounded-lg bg-gradient-to-r from-primary to-primary-container text-white font-bold text-lg shadow-lg hover:shadow-primary/25 hover:scale-[1.01] transition-all duration-300 disabled:opacity-60" type="submit" disabled={loading}>
                {loading ? 'Creating account...' : 'Create Tenant Account'}
              </button>
              <p className="text-center text-on-surface-variant">
                Already have an account? <Link className="text-primary font-bold hover:underline underline-offset-4 decoration-2" to="/login">Sign in</Link>
              </p>
            </div>
          </form>
        </div>
      </section>
    </main>
  );
}
