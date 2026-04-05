import LandlordSidebar from '@/components/LandlordSidebar';
import { useAuth } from '@/lib/auth';

export default function LandlordDashboard() {
  const { user } = useAuth();
  const displayName = user?.name || 'Landlord';
  const initials = displayName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

  return (
    <div className="bg-surface text-on-background min-h-screen">
      <LandlordSidebar activePath="/landlord" />
      <TopBar initials={initials} />
      <main className="ml-64 pt-24 pb-12 px-12">
        <DashboardHeader name={displayName} />
        <SummaryCards />
        <RecentPayouts />
        <BottomSection />
      </main>
      <DashboardFooter />
    </div>
  );
}

function TopBar({ initials }: { initials: string }) {
  return (
    <header className="fixed top-0 right-0 w-[calc(100%-16rem)] h-16 z-40 bg-white/80 backdrop-blur-md shadow-sm shadow-blue-900/5 flex justify-between items-center px-8">
      <div className="relative w-96">
        <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xl">search</span>
        <input className="w-full bg-surface-container-low border-none rounded-lg pl-10 pr-4 py-2 text-sm focus:ring-2 focus:ring-blue-100 transition-all" placeholder="Search properties, tenants, or payouts..." type="text" />
      </div>
      <div className="flex items-center gap-6">
        <button className="relative text-slate-500 hover:text-blue-900 transition-colors">
          <span className="material-symbols-outlined">notifications</span>
          <span className="absolute top-0 right-0 w-2 h-2 bg-error rounded-full" />
        </button>
        <button className="text-slate-500 hover:text-blue-900 transition-colors">
          <span className="material-symbols-outlined">help_outline</span>
        </button>
        <div className="h-8 w-[1px] bg-slate-200" />
        <div className="w-8 h-8 rounded-full bg-primary-container flex items-center justify-center text-white text-xs font-bold">
          {initials}
        </div>
      </div>
    </header>
  );
}

function DashboardHeader({ name }: { name: string }) {
  return (
    <div className="flex justify-between items-end mb-10">
      <div>
        <h2 className="text-4xl font-extrabold text-on-background font-headline tracking-tight">Welcome back, {name}</h2>
        <p className="text-on-surface-variant mt-2 text-lg">Here&apos;s what&apos;s happening with your portfolio today.</p>
      </div>
      <div className="flex gap-3">
        <button className="bg-surface-container-high text-on-primary-container px-6 py-2.5 rounded-lg font-semibold text-sm hover:bg-surface-container-highest transition-colors">Download Report</button>
        <button className="bg-gradient-to-br from-primary to-primary-container text-white px-6 py-2.5 rounded-lg font-semibold text-sm shadow-lg shadow-primary/20 hover:opacity-90 transition-all flex items-center gap-2">
          <span className="material-symbols-outlined text-sm">add</span>
          Add Property
        </button>
      </div>
    </div>
  );
}

const stats = [
  { icon: 'payments', iconBg: 'bg-blue-50', iconColor: 'text-primary', badge: '+12% vs last mo', badgeColor: 'text-primary', label: 'Total Income This Month', value: '$4,500.00' },
  { icon: 'schedule', iconBg: 'bg-orange-50', iconColor: 'text-tertiary-container', badge: '2 Pending', badgeColor: 'text-tertiary-container', label: 'Pending Payouts', value: '$1,500.00' },
  { icon: 'domain', iconBg: 'bg-indigo-50', iconColor: 'text-secondary', badge: '', badgeColor: '', label: 'Active Properties', value: '3' },
  { icon: 'group', iconBg: 'bg-slate-50', iconColor: 'text-on-surface', badge: '', badgeColor: '', label: 'Active Tenants', value: '5' },
];

function SummaryCards() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-10">
      {stats.map((s) => (
        <div key={s.label} className="bg-surface-container-lowest p-6 rounded-xl border border-outline-variant/10 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className={`p-2 ${s.iconBg} rounded-lg ${s.iconColor}`}>
              <span className="material-symbols-outlined">{s.icon}</span>
            </div>
            {s.badge && <span className={`text-[10px] font-bold ${s.badgeColor} uppercase tracking-widest`}>{s.badge}</span>}
          </div>
          <p className="text-outline uppercase tracking-wider text-[11px]">{s.label}</p>
          <h3 className="text-2xl font-bold font-headline text-on-background mt-1">{s.value}</h3>
        </div>
      ))}
    </div>
  );
}

const payouts = [
  { date: 'Jun 16 2025', initials: 'AS', initialsBg: 'bg-blue-100 text-primary', name: 'Alex Sterling', property: '123 Oak St 4B', amount: '$1,485.00', status: 'Funds Transferred', statusBg: 'bg-blue-50 text-primary' },
  { date: 'Jun 16 2025', initials: 'MC', initialsBg: 'bg-orange-100 text-tertiary-container', name: 'Maria Chen', property: '456 Elm Dr', amount: '$1,980.00', status: 'Processing Payment', statusBg: 'bg-orange-50 text-tertiary-container' },
  { date: 'Jun 1 2025', initials: 'JW', initialsBg: 'bg-slate-100 text-slate-600', name: 'James Wilson', property: '789 Pine Ave', amount: '$985.00', status: 'Funds Transferred', statusBg: 'bg-blue-50 text-primary' },
];

function RecentPayouts() {
  return (
    <div className="bg-surface-container-low rounded-2xl overflow-hidden p-8">
      <div className="flex justify-between items-center mb-8">
        <h4 className="text-xl font-bold font-headline text-on-background">Recent Payouts</h4>
        <a href="/landlord/payouts" className="text-primary font-semibold text-sm flex items-center gap-1 hover:underline">
          View all history <span className="material-symbols-outlined text-sm">arrow_forward</span>
        </a>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="text-outline uppercase text-[11px] tracking-widest">
              <th className="pb-6 px-4 font-semibold">Date</th>
              <th className="pb-6 px-4 font-semibold">Tenant</th>
              <th className="pb-6 px-4 font-semibold">Property</th>
              <th className="pb-6 px-4 font-semibold">Amount (USD)</th>
              <th className="pb-6 px-4 font-semibold">Status</th>
              <th className="pb-6 px-4 font-semibold" />
            </tr>
          </thead>
          <tbody>
            {payouts.map((p, i) => (
              <tr key={i} className="bg-white/40 hover:bg-white transition-colors group">
                <td className="py-5 px-4 rounded-l-xl text-sm font-medium text-on-background">{p.date}</td>
                <td className="py-5 px-4">
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-full ${p.initialsBg} flex items-center justify-center text-xs font-bold`}>{p.initials}</div>
                    <span className="text-sm font-semibold text-on-background">{p.name}</span>
                  </div>
                </td>
                <td className="py-5 px-4 text-sm text-on-surface-variant">{p.property}</td>
                <td className="py-5 px-4 text-sm font-bold text-on-background">{p.amount}</td>
                <td className="py-5 px-4">
                  <span className={`inline-flex items-center px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider ${p.statusBg}`}>{p.status}</span>
                </td>
                <td className="py-5 px-4 rounded-r-xl text-right">
                  <button className="text-outline hover:text-primary transition-colors">
                    <span className="material-symbols-outlined">more_vert</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function BottomSection() {
  return (
    <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-8">
      <div className="md:col-span-2 bg-surface-container-highest/30 rounded-2xl p-8 flex items-center gap-8 relative overflow-hidden">
        <div className="relative z-10 max-w-md">
          <h5 className="text-2xl font-bold font-headline text-blue-900 mb-2">Automate your portfolio</h5>
          <p className="text-slate-600 mb-6">Invite your tenants to RentFlow and experience touchless rent collection with instant bank verification.</p>
          <button className="bg-primary text-white px-6 py-2.5 rounded-lg font-semibold text-sm hover:opacity-90 transition-all flex items-center gap-2">
            Invite Tenant
            <span className="material-symbols-outlined text-sm">send</span>
          </button>
        </div>
        <div className="hidden md:block absolute right-0 top-0 h-full w-1/3">
          <img
            alt="Modern office"
            className="w-full h-full object-cover opacity-20 mix-blend-overlay"
            src="https://lh3.googleusercontent.com/aida-public/AB6AXuCw8d2jdQKNVyOPUP1Co_i_smD00maG71xZiOuTuFDdzuPwqW2uXY6NVRaUh1yi8zKE7eEkzWlFNAUF49ebMd7rHlvFryPmXXh35sKwAuk_iuKhIQoS7cUyoZl8Vijge7Qg3uke54Ptcv2nK2oC_sSUhokP9i97FyqET31nUrR5LprY53Txsd5LFZOBps91wy_R4hz8pSsjnLTd-0mW7CGqzW-osHW7dgEN0gojXnK5Pw0u8r0tytJdkgC3pru-QopD35hDR9sX-_Qu"
          />
        </div>
      </div>
      <div className="bg-tertiary-fixed rounded-2xl p-8 border border-tertiary-container/10">
        <div className="flex items-center gap-3 mb-4">
          <span className="material-symbols-outlined text-tertiary">notifications_active</span>
          <h5 className="font-bold text-tertiary font-headline">Liquidity Tracker</h5>
        </div>
        <p className="text-sm text-on-tertiary-fixed-variant mb-4">Upcoming Due Dates</p>
        <div className="space-y-4">
          <div className="flex justify-between items-center bg-white/50 p-3 rounded-lg">
            <span className="text-xs font-bold text-tertiary uppercase">Jun 25</span>
            <span className="text-xs font-medium text-slate-700">Property Tax - Oak St</span>
            <span className="text-xs font-bold">$1,240</span>
          </div>
          <div className="flex justify-between items-center bg-white/50 p-3 rounded-lg">
            <span className="text-xs font-bold text-tertiary uppercase">Jul 01</span>
            <span className="text-xs font-medium text-slate-700">Insurance Renewal</span>
            <span className="text-xs font-bold">$450</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function DashboardFooter() {
  return (
    <footer className="w-[calc(100%-16rem)] ml-64 py-8 px-12 bg-slate-50 flex justify-between items-center">
      <div className="flex items-center gap-8">
        <span className="font-headline font-bold text-blue-900">RentFlow</span>
        <p className="text-slate-400 text-[12px] uppercase tracking-wider">&copy; 2025 RentFlow Editorial Systems</p>
      </div>
      <div className="flex gap-6">
        <a className="text-[12px] uppercase tracking-wider text-slate-400 hover:text-blue-900 transition-colors" href="#">Privacy Policy</a>
        <a className="text-[12px] uppercase tracking-wider text-slate-400 hover:text-blue-900 transition-colors" href="#">Terms of Service</a>
        <a className="text-[12px] uppercase tracking-wider text-slate-400 hover:text-blue-900 transition-colors" href="#">Support</a>
        <a className="text-[12px] uppercase tracking-wider text-slate-400 hover:text-blue-900 transition-colors" href="#">Contact</a>
      </div>
    </footer>
  );
}
