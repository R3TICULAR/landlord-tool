import { useState } from 'react';
import { useAuth } from '@/lib/auth';

export default function Login() {
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen w-full bg-background font-body text-on-background antialiased">
      {/* Left Panel */}
      <section className="relative hidden lg:flex lg:w-1/2 btn-primary-gradient items-center justify-center p-12 overflow-hidden">
        <div className="absolute inset-0 z-0 opacity-20 grayscale mix-blend-overlay">
          <img alt="modern architecture" className="w-full h-full object-cover" src="https://lh3.googleusercontent.com/aida-public/AB6AXuAaKHRco0WwunNJhYoud7fP92GQ9dd2_FmHo64qP3jg2si2d8AxIKoZ1rC8rsuhT0wkmPwZ9fZxMF-hW0XosbYKUwRIvou2P94JzGusD1u8NmsN1kVwugykd9NXIC8CVGU9WQLRvoDfN6taOh9l107Ae69GGXyW7LkDG-ab31HVPAXKAnR65xGUh8HgD37XcKZmnH2gsOCfDhr3wmn6ekxrrI6pjXz5YOuhkPjcQxESQ4MO_1bJRORgZW23AMQ7ZPGnLu_KqtOk30kf" />
        </div>
        <div className="relative z-10 w-full max-w-lg">
          <div className="mb-12">
            <span className="font-headline font-black text-4xl text-white tracking-tight">RentFlow</span>
          </div>
          <h1 className="font-headline font-extrabold text-6xl text-white leading-tight tracking-tight">Rent payments, simplified.</h1>
          <p className="mt-6 text-on-primary-container text-xl font-medium max-w-md">The modern standard for property management and fluid financial flows.</p>
          <div className="mt-16 flex items-center gap-4">
            <div className="w-12 h-[2px] bg-primary-fixed-dim/30" />
            <span className="text-primary-fixed text-sm font-bold uppercase tracking-widest">Architectural Flow Design</span>
          </div>
        </div>
        <div className="absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-white/5 blur-3xl" />
      </section>

      {/* Right Panel */}
      <section className="w-full lg:w-1/2 flex items-center justify-center bg-surface-container-lowest p-6 md:p-12">
        <div className="w-full max-w-md">
          <div className="lg:hidden mb-12 flex justify-center">
            <span className="font-headline font-black text-3xl text-primary tracking-tight">RentFlow</span>
          </div>
          <div className="mb-10 text-center lg:text-left">
            <h2 className="font-headline font-bold text-3xl text-on-surface mb-2">Welcome back</h2>
            <p className="text-on-surface-variant">Enter your credentials to access your dashboard.</p>
          </div>

          <form className="space-y-6" onSubmit={handleSubmit}>
            {error && (
              <div className="p-3 bg-error-container text-on-error-container rounded-lg text-sm font-medium">{error}</div>
            )}
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-on-surface-variant" htmlFor="email">Email Address</label>
              <input className="w-full px-4 py-3.5 bg-surface-container-low border-0 border-b-2 border-primary-fixed focus:border-primary focus:ring-0 rounded-lg transition-all font-body text-on-surface placeholder:text-outline" id="email" placeholder="name@company.com" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>

            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="block text-sm font-semibold text-on-surface-variant" htmlFor="password">Password</label>
              </div>
              <div className="relative">
                <input className="w-full px-4 py-3.5 bg-surface-container-low border-0 border-b-2 border-primary-fixed focus:border-primary focus:ring-0 rounded-lg transition-all font-body text-on-surface placeholder:text-outline" id="password" placeholder="••••••••" type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} />
                <button className="absolute right-4 top-1/2 -translate-y-1/2 text-primary font-bold text-xs uppercase tracking-wider hover:opacity-80 transition-opacity" type="button" onClick={() => setShowPassword(!showPassword)}>
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <label className="flex items-center group cursor-pointer">
                <input className="w-5 h-5 rounded border-outline-variant text-primary focus:ring-primary/20 transition-all cursor-pointer" type="checkbox" />
                <span className="ml-3 text-sm text-on-surface-variant group-hover:text-on-surface transition-colors">Remember me</span>
              </label>
              <a className="text-sm font-semibold text-primary hover:underline transition-all" href="#">Forgot password?</a>
            </div>

            <button className="w-full btn-primary-gradient text-white font-bold py-4 rounded-lg shadow-lg hover:shadow-xl active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-60" type="submit" disabled={loading}>
              {loading ? 'Signing in...' : 'Sign In'}
              {!loading && <span className="material-symbols-outlined text-sm">arrow_forward</span>}
            </button>
          </form>

          {/* Social Logins */}
          <div className="mt-10">
            <div className="relative flex items-center justify-center mb-8">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-outline-variant/30" />
              </div>
              <span className="relative px-4 bg-surface-container-lowest text-xs font-bold text-outline uppercase tracking-widest">Or continue with</span>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <button className="flex items-center justify-center gap-3 px-4 py-3 border border-outline-variant/30 rounded-lg hover:bg-surface-container-low transition-colors">
                <span className="text-sm font-semibold text-on-surface">Google</span>
              </button>
              <button className="flex items-center justify-center gap-3 px-4 py-3 border border-outline-variant/30 rounded-lg hover:bg-surface-container-low transition-colors">
                <span className="material-symbols-outlined text-on-surface text-xl">phone_iphone</span>
                <span className="text-sm font-semibold text-on-surface">Apple</span>
              </button>
            </div>
          </div>

          <p className="mt-12 text-center text-on-surface-variant text-sm">
            Don&apos;t have an account? <span className="font-semibold">Sign up as a </span>
            <a className="text-primary font-bold hover:underline" href="/register/landlord">Landlord</a>
            <span className="text-outline-variant mx-1">or</span>
            <a className="text-primary font-bold hover:underline" href="/register/tenant">Tenant</a>
          </p>
        </div>
      </section>
    </main>
  );
}
