import LandingHero from '@/components/LandingHero';
import PublicNav from '@/components/PublicNav';
import { Link } from 'react-router-dom';

export default function LandingPage() {
  return (
    <div className="bg-background text-on-background selection:bg-primary-fixed selection:text-on-primary-fixed">
      <PublicNav />
      <main className="pt-20">
        <LandingHero />
        <LiquidityTracker />
        <FeaturesSection />
        <TestimonialsSection />
        <CTASection />
      </main>
      <Footer />
    </div>
  );
}

function LiquidityTracker() {
  return (
    <section className="bg-surface-container-low py-12">
      <div className="max-w-7xl mx-auto px-6">
        <div className="bg-surface-container-lowest p-8 rounded-2xl flex flex-col md:flex-row items-center justify-between gap-8 border border-outline-variant/5">
          <div className="flex gap-6 items-center">
            <div className="w-16 h-16 bg-tertiary-container rounded-full flex items-center justify-center">
              <span className="material-symbols-outlined text-white text-3xl">event_upcoming</span>
            </div>
            <div>
              <h3 className="text-xl font-bold text-on-surface">Liquidity Tracker</h3>
              <p className="text-on-surface-variant">System-wide upcoming due dates within 72 hours</p>
            </div>
          </div>
          <div className="flex gap-4">
            <div className="px-6 py-3 bg-tertiary-fixed rounded-xl">
              <p className="text-xs font-bold text-on-tertiary-fixed-variant uppercase tracking-widest">At Risk</p>
              <p className="text-2xl font-black text-on-tertiary-fixed">12 Units</p>
            </div>
            <div className="px-6 py-3 bg-primary-fixed rounded-xl">
              <p className="text-xs font-bold text-on-primary-fixed-variant uppercase tracking-widest">Scheduled</p>
              <p className="text-2xl font-black text-on-primary-fixed">148 Units</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function FeaturesSection() {
  return (
    <section className="py-24 px-6 max-w-7xl mx-auto">
      <div className="mb-16 text-center lg:text-left">
        <h2 className="text-4xl lg:text-5xl font-extrabold text-on-surface mb-4">Enterprise tools for local rentals.</h2>
        <p className="text-on-surface-variant max-w-2xl text-lg">We&apos;ve built the world&apos;s most intuitive payment rails for property management.</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        <div className="md:col-span-8 bg-surface-container-low p-10 rounded-2xl hover:bg-surface-container transition-colors group">
          <div className="w-14 h-14 bg-primary text-white rounded-xl flex items-center justify-center mb-6 shadow-lg shadow-primary/20">
            <span className="material-symbols-outlined text-3xl">bolt</span>
          </div>
          <h3 className="text-2xl font-extrabold mb-4">Instant Payments</h3>
          <p className="text-on-surface-variant text-lg leading-relaxed max-w-md">Transfer funds from tenant to landlord instantly. No more waiting 3-5 business days for bank clearance. Real money, real time.</p>
          <div className="mt-8 flex gap-2">
            <span className="px-3 py-1 bg-white rounded-full text-xs font-bold text-primary">ACH Transfer</span>
            <span className="px-3 py-1 bg-white rounded-full text-xs font-bold text-primary">Debit Cards</span>
            <span className="px-3 py-1 bg-white rounded-full text-xs font-bold text-primary">Wire Transfer</span>
          </div>
        </div>
        <div className="md:col-span-4 bg-primary text-white p-10 rounded-2xl flex flex-col justify-between">
          <div>
            <span className="material-symbols-outlined text-4xl mb-6">autorenew</span>
            <h3 className="text-2xl font-extrabold mb-4">Automatic Recurring Billing</h3>
            <p className="text-blue-100 leading-relaxed">Set it and forget it. Automated monthly cycles ensure you never miss a payment or have to ask twice.</p>
          </div>
          <div className="mt-12 flex justify-end">
            <span className="material-symbols-outlined text-6xl opacity-20">schedule_send</span>
          </div>
        </div>
        <div className="md:col-span-4 bg-white p-10 rounded-2xl border border-outline-variant/10 shadow-sm hover:shadow-xl transition-all">
          <div className="w-14 h-14 bg-surface-container text-primary rounded-xl flex items-center justify-center mb-6">
            <span className="material-symbols-outlined text-3xl">monitoring</span>
          </div>
          <h3 className="text-2xl font-extrabold mb-4">Real-time Tracking</h3>
          <p className="text-on-surface-variant leading-relaxed">Personalized dashboards for both parties. See payment status, history, and receipts instantly.</p>
        </div>
        <div className="md:col-span-8 bg-surface-container-highest p-10 rounded-2xl flex flex-col md:flex-row gap-8 items-center">
          <div className="flex-1">
            <div className="w-14 h-14 bg-error-container text-on-error-container rounded-xl flex items-center justify-center mb-6">
              <span className="material-symbols-outlined text-3xl">notifications_active</span>
            </div>
            <h3 className="text-2xl font-extrabold mb-4">Late Fee Management</h3>
            <p className="text-on-surface-variant leading-relaxed">Automated reminders and fee application. Professional enforcement without the awkward conversations.</p>
          </div>
          <div className="flex-1 w-full bg-white/50 p-6 rounded-xl border border-white/80">
            <div className="flex justify-between items-center mb-4">
              <span className="text-sm font-bold opacity-60">Overdue Notice</span>
              <span className="text-xs bg-error text-white px-2 py-0.5 rounded">Sent</span>
            </div>
            <div className="space-y-3">
              <div className="h-2 bg-error/20 rounded w-full" />
              <div className="h-2 bg-error/20 rounded w-4/5" />
              <div className="h-2 bg-error/20 rounded w-3/5" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function TestimonialsSection() {
  const testimonials = [
    {
      quote: "RentFlow has completely automated my rent collection. I haven't had to send a manual reminder in six months. The instant transfers are a game changer.",
      name: 'Marcus Sterling',
      role: 'Portfolio Manager, 42 Units',
      img: 'https://lh3.googleusercontent.com/aida-public/AB6AXuA99riOboycEYyYWBfinTuyEVzP1d6j8N8CeEssNOiBVJSZMDXpUtXNgrugkFpsmTZ32BcShmKGzC7qQvdVrljktpr0x1MWCDZvUWb4AYAD8j2EahKQ7QOxC-khmVYXbdJVeyJbCF0Po-AVwYvZswdZVVkATCuyvN1jnjZqGclaHIBwDd7xcGcbHjYY9ALwcDZ7cHVQq_tDulUKUV6VWZ8fb4FnJ4Xl8lBYhw-2ixOe-6g91d7DCnGqnaOcNersV4AzQJhw17c_bR9q',
    },
    {
      quote: "As a tenant, I love the transparency. I get a receipt immediately, and being able to set up auto-pay means I never have to worry about late fees.",
      name: 'Sarah Jenkins',
      role: 'Verified Tenant',
      img: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBZxDF-nUNLDazINU5tCLzd0maAZwbAnwETRDcZkoY_hZ108Sd6Lv4ueQzTLWAldeWB4vC3VA3LlMYX0PLe-fZwq9n0GwxiVoaOPEElO0ghPP4GB3IluZ5uWSfwwTYvaobW1n29RaH4UleRkARtMEqHEJvlP9Tm5zpleVgZJnNvVzkQrzEmYLXJ_EVtAEGl73_L7vhjS8X6WImRqLKrXC5eVrAPPmQdsgwfzcVPOFvPKBMTPlVy4oboZnnAkOd-s7XDNxY_pty2HziC',
    },
    {
      quote: "The real-time dashboard gives me peace of mind. I can see exactly who has paid and who is pending across all my properties from my phone.",
      name: 'David Chen',
      role: 'Independent Landlord',
      img: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDa7THZi3ywic2eqDn_evP7cdPQkEurm6Ph5QKpPNyqtlVFJ8uTozd8vRYjDHVUQqXkHJuwaWMkU8z-f1OHc2ZP6uxkX_n_WVJgvT3qzZIYs4ch3seEDo-8QR9Qb4LvP9wic2koxKvQTcQ9_7i1KTcdjc-EauQotw7Oyu1KvxqaALH4NRKrvMUFxuGrWJf4Vq2kx0Ww5s2eAG-THFoX2WbQsMV8ZXBWdoipvJLn3I2WYdm0M0y2kxHwAYu9_diEKcgfGzgGKTXGuntN',
    },
  ];

  return (
    <section className="py-24 bg-surface-container-low">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center mb-16">
          <h2 className="text-4xl font-extrabold mb-4">Trusted by 10k+ Landlords</h2>
          <p className="text-on-surface-variant">See why managers are switching to RentFlow for their portfolios.</p>
        </div>
        <div className="grid md:grid-cols-3 gap-8">
          {testimonials.map((t) => (
            <div key={t.name} className="bg-surface-container-lowest p-8 rounded-2xl border border-outline-variant/5 shadow-sm">
              <div className="flex gap-1 mb-6">
                {[...Array(5)].map((_, i) => (
                  <span key={i} className="material-symbols-outlined text-primary">star</span>
                ))}
              </div>
              <p className="text-on-surface-variant leading-relaxed mb-8 italic">&ldquo;{t.quote}&rdquo;</p>
              <div className="flex items-center gap-4">
                <img className="w-12 h-12 rounded-full object-cover" alt={t.name} src={t.img} />
                <div>
                  <p className="font-bold text-on-surface">{t.name}</p>
                  <p className="text-xs text-on-surface-variant">{t.role}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function CTASection() {
  return (
    <section className="py-24">
      <div className="max-w-5xl mx-auto px-6">
        <div className="bg-primary-container rounded-3xl p-12 lg:p-20 text-center relative overflow-hidden">
          <div className="absolute top-0 right-0 p-12 opacity-10">
            <span className="material-symbols-outlined text-[200px] text-white">payments</span>
          </div>
          <h2 className="text-4xl lg:text-5xl font-black text-white mb-6 relative z-10">Ready to flow?</h2>
          <p className="text-primary-fixed text-lg mb-10 max-w-xl mx-auto relative z-10">Join thousands of landlords and tenants who have simplified their monthly rent cycle with RentFlow.</p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center relative z-10">
            <button className="bg-white text-primary px-10 py-4 rounded-xl font-bold text-lg hover:bg-primary-fixed transition-all">Create Free Account</button>
            <button className="bg-primary text-white border border-white/20 px-10 py-4 rounded-xl font-bold text-lg hover:bg-white/10 transition-all">Schedule a Demo</button>
          </div>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="w-full border-t border-slate-200/50 bg-slate-50">
      <div className="max-w-7xl mx-auto px-6 py-12 grid grid-cols-2 md:grid-cols-4 gap-8">
        <div className="col-span-2 md:col-span-1">
          <div className="text-xl font-bold text-blue-900 mb-4">RentFlow</div>
          <p className="text-slate-500 text-sm leading-relaxed mb-6">Modernizing the way the world pays rent, one transaction at a time.</p>
          <div className="text-xs text-slate-400">&copy; 2025 RentFlow Inc. All rights reserved.</div>
        </div>
        <div>
          <h4 className="font-bold text-blue-900 mb-4">Company</h4>
          <ul className="space-y-2 text-sm">
            <li><a className="text-slate-500 hover:text-blue-700 hover:underline transition-all" href="#">About</a></li>
            <li><a className="text-slate-500 hover:text-blue-700 hover:underline transition-all" href="#">Careers</a></li>
            <li><a className="text-slate-500 hover:text-blue-700 hover:underline transition-all" href="#">Press</a></li>
          </ul>
        </div>
        <div>
          <h4 className="font-bold text-blue-900 mb-4">Legal</h4>
          <ul className="space-y-2 text-sm">
            <li><a className="text-slate-500 hover:text-blue-700 hover:underline transition-all" href="#">Privacy Policy</a></li>
            <li><a className="text-slate-500 hover:text-blue-700 hover:underline transition-all" href="#">Terms of Service</a></li>
            <li><a className="text-slate-500 hover:text-blue-700 hover:underline transition-all" href="#">Contact</a></li>
          </ul>
        </div>
        <div>
          <h4 className="font-bold text-blue-900 mb-4">Resources</h4>
          <ul className="space-y-2 text-sm">
            <li><a className="text-slate-500 hover:text-blue-700 hover:underline transition-all" href="#">Blog</a></li>
            <li><a className="text-slate-500 hover:text-blue-700 hover:underline transition-all" href="#">Help Center</a></li>
            <li><a className="text-slate-500 hover:text-blue-700 hover:underline transition-all" href="#">Guides</a></li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
