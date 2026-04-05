import TenantSidebar from '@/components/TenantSidebar';
import { useAuth } from '@/lib/auth';

export default function TenantDashboard() {
  const { user } = useAuth();
  const displayName = user?.name || 'Tenant';

  return (
    <div className="bg-background text-on-background min-h-screen">
      <TenantSidebar activePath="/tenant" />
      <main className="ml-64 p-8 lg:p-12 max-w-[1400px]">
        <Header name={displayName} />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <RentSummaryCard />
          <RightColumn />
          <RecentPayments />
        </div>
        <DashboardFooter />
      </main>
    </div>
  );
}

function Header({ name }: { name: string }) {
  return (
    <header className="mb-12 flex justify-between items-end">
      <div>
        <h1 className="text-4xl font-extrabold text-on-surface tracking-tight mb-2">Welcome back, {name}</h1>
        <p className="text-on-surface-variant font-medium">Your account is in good standing.</p>
      </div>
      <div className="hidden lg:flex items-center gap-4">
        <div className="text-right">
          <p className="text-sm font-bold text-on-surface">{name}</p>
          <p className="text-xs text-outline">RentFlow Tenant</p>
        </div>
        <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-primary-container bg-primary-container flex items-center justify-center text-white font-bold">
          {name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)}
        </div>
      </div>
    </header>
  );
}

function RentSummaryCard() {
  return (
    <section className="lg:col-span-8 bg-surface-container-lowest rounded-xl p-8 shadow-sm border border-outline-variant/10">
      <div className="flex justify-between items-start mb-10">
        <div>
          <h2 className="text-label text-xs font-bold uppercase tracking-widest text-primary mb-1">Current Statement</h2>
          <div className="flex items-baseline gap-2">
            <span className="text-5xl font-extrabold text-on-surface">$1,500.00</span>
            <span className="text-on-surface-variant font-medium">Total Balance</span>
          </div>
        </div>
        <div className="bg-primary-container/10 px-4 py-2 rounded-full">
          <span className="text-primary text-sm font-bold">Due June 15, 2025</span>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="p-6 bg-surface-container-low rounded-xl">
          <p className="text-on-surface-variant text-sm mb-1">Grace Period ends</p>
          <p className="text-on-surface font-bold text-lg">June 20, 2025</p>
        </div>
        <div className="p-6 bg-surface-container-low rounded-xl">
          <p className="text-on-surface-variant text-sm mb-1">Late Fees</p>
          <p className="text-on-surface font-bold text-lg">$0.00</p>
        </div>
        <div className="p-6 bg-tertiary-container/5 border border-tertiary/10 rounded-xl">
          <div className="flex items-center gap-2 mb-1">
            <span className="material-symbols-outlined text-tertiary text-sm">info</span>
            <p className="text-tertiary font-bold text-sm">Status</p>
          </div>
          <p className="text-on-surface font-bold text-lg">Ready to Pay</p>
        </div>
      </div>
      <div className="mt-10 flex flex-col sm:flex-row gap-4">
        <button className="px-8 py-4 btn-primary-gradient text-white font-bold rounded-lg flex items-center justify-center gap-2 shadow-lg hover:brightness-110 active:scale-95 transition-all">
          <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>bolt</span>
          Pay Rent Now
        </button>
        <button className="px-8 py-4 bg-surface-container-high text-on-primary-container font-bold rounded-lg hover:bg-surface-container-highest transition-all flex items-center justify-center gap-2">
          <span className="material-symbols-outlined">sync</span>
          Set Up Autopay
        </button>
      </div>
    </section>
  );
}

function RightColumn() {
  return (
    <section className="lg:col-span-4 flex flex-col gap-8">
      <div className="bg-primary-container rounded-xl p-8 text-on-primary shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16 blur-2xl" />
        <h3 className="font-headline font-bold text-lg mb-6 flex items-center gap-2">
          <span className="material-symbols-outlined">event_repeat</span>
          Scheduled Activity
        </h3>
        <div className="space-y-4">
          <p className="text-on-primary/80 text-sm leading-relaxed">Your smart payments are active. Next transaction is secured.</p>
          <div className="bg-white/10 backdrop-blur-md rounded-lg p-4 border border-white/20">
            <p className="text-xs font-bold uppercase tracking-tighter opacity-80 mb-1">Auto-pay scheduled</p>
            <p className="text-xl font-bold">July 15, 2025</p>
          </div>
        </div>
        <div className="mt-8 pt-6 border-t border-white/10">
          <a className="text-sm font-bold underline underline-offset-4 hover:text-white transition-colors" href="/tenant/recurring">
            Manage Recurring Settings
          </a>
        </div>
      </div>
      <div className="bg-surface-container-low rounded-xl p-6 border border-outline-variant/15">
        <h4 className="font-headline font-bold text-on-surface mb-4">Liquidity Forecast</h4>
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-tertiary-container flex items-center justify-center">
            <span className="material-symbols-outlined text-white">calendar_month</span>
          </div>
          <div>
            <p className="text-xs text-on-surface-variant font-bold uppercase">Upcoming Due Date</p>
            <p className="text-on-surface font-bold">June 15, 2025</p>
          </div>
        </div>
      </div>
    </section>
  );
}

const payments = [
  { date: 'May 15, 2025', desc: 'Monthly Rent - Unit 402', amount: '$1,500.00', status: 'Payment Received', color: 'bg-blue-100 text-blue-900', dot: 'bg-blue-600' },
  { date: 'Apr 15, 2025', desc: 'Monthly Rent - Unit 402', amount: '$1,500.00', status: 'Payment Received', color: 'bg-blue-100 text-blue-900', dot: 'bg-blue-600' },
  { date: 'Mar 15, 2025', desc: 'Monthly Rent - Unit 402', amount: '$1,500.00', status: 'Funds Transferred', color: 'bg-blue-50 text-blue-500', dot: 'bg-blue-400' },
  { date: 'Feb 15, 2025', desc: 'Monthly Rent - Unit 402', amount: '$1,500.00', status: 'Processing Payment', color: 'bg-amber-50 text-amber-700 border border-amber-200', dot: 'bg-amber-500' },
  { date: 'Jan 15, 2025', desc: 'Monthly Rent - Unit 402', amount: '$1,500.00', status: 'Payment Received', color: 'bg-blue-100 text-blue-900', dot: 'bg-blue-600' },
];

function RecentPayments() {
  return (
    <section className="lg:col-span-12">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-on-surface">Recent Payments</h2>
        <a href="/tenant/history" className="text-primary font-bold text-sm hover:underline">View All History</a>
      </div>
      <div className="bg-surface-container-lowest rounded-xl shadow-sm border border-outline-variant/10 overflow-hidden">
        <table className="w-full border-collapse">
          <thead className="bg-surface-container-low border-b border-outline-variant/15">
            <tr>
              <th className="text-left px-8 py-4 text-xs font-black text-on-surface-variant uppercase tracking-widest">Date</th>
              <th className="text-left px-8 py-4 text-xs font-black text-on-surface-variant uppercase tracking-widest">Description</th>
              <th className="text-left px-8 py-4 text-xs font-black text-on-surface-variant uppercase tracking-widest">Amount</th>
              <th className="text-left px-8 py-4 text-xs font-black text-on-surface-variant uppercase tracking-widest">Status</th>
              <th className="text-right px-8 py-4 text-xs font-black text-on-surface-variant uppercase tracking-widest">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/10">
            {payments.map((p, i) => (
              <tr key={i} className="hover:bg-surface-container-low transition-colors group">
                <td className="px-8 py-5 text-sm font-medium text-on-surface">{p.date}</td>
                <td className="px-8 py-5 text-sm text-on-surface-variant">{p.desc}</td>
                <td className="px-8 py-5 text-sm font-bold text-on-surface">{p.amount}</td>
                <td className="px-8 py-5">
                  <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${p.color}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${p.dot}`} />
                    {p.status}
                  </span>
                </td>
                <td className="px-8 py-5 text-right">
                  <button className="p-2 rounded-lg hover:bg-white text-on-surface-variant group-hover:text-primary transition-all">
                    <span className="material-symbols-outlined text-[20px]">download</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function DashboardFooter() {
  return (
    <footer className="mt-24 pt-12 border-t border-slate-200/50">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-12">
        <div className="col-span-1">
          <span className="text-xl font-bold text-blue-900 mb-4 block">RentFlow</span>
          <p className="text-sm text-slate-500 leading-relaxed">Simplifying the rental experience for modern tenants and property managers.</p>
        </div>
        <div>
          <h5 className="font-bold text-blue-900 text-sm mb-4">Company</h5>
          <ul className="space-y-2">
            <li><a className="text-sm text-slate-500 hover:text-blue-700 hover:underline transition-all" href="#">About</a></li>
            <li><a className="text-sm text-slate-500 hover:text-blue-700 hover:underline transition-all" href="#">Careers</a></li>
            <li><a className="text-sm text-slate-500 hover:text-blue-700 hover:underline transition-all" href="#">Contact</a></li>
          </ul>
        </div>
        <div>
          <h5 className="font-bold text-blue-900 text-sm mb-4">Legal</h5>
          <ul className="space-y-2">
            <li><a className="text-sm text-slate-500 hover:text-blue-700 hover:underline transition-all" href="#">Privacy Policy</a></li>
            <li><a className="text-sm text-slate-500 hover:text-blue-700 hover:underline transition-all" href="#">Terms of Service</a></li>
          </ul>
        </div>
        <div>
          <h5 className="font-bold text-blue-900 text-sm mb-4">Resources</h5>
          <ul className="space-y-2">
            <li><a className="text-sm text-slate-500 hover:text-blue-700 hover:underline transition-all" href="#">Help Center</a></li>
            <li><a className="text-sm text-slate-500 hover:text-blue-700 hover:underline transition-all" href="#">Tenant Blog</a></li>
          </ul>
        </div>
      </div>
      <div className="flex justify-between items-center py-8 border-t border-slate-200/20">
        <p className="text-xs text-slate-500 font-medium">&copy; 2025 RentFlow Inc. All rights reserved.</p>
        <div className="flex gap-4">
          <span className="material-symbols-outlined text-slate-400 cursor-pointer hover:text-primary transition-colors">public</span>
          <span className="material-symbols-outlined text-slate-400 cursor-pointer hover:text-primary transition-colors">shield</span>
        </div>
      </div>
    </footer>
  );
}
