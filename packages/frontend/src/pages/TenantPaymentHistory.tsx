import { useState } from 'react';
import TenantSidebar from '@/components/TenantSidebar';

export default function TenantPaymentHistory() {
  const [dateRange, setDateRange] = useState('Last 30 days');
  const [currentPage, setCurrentPage] = useState(1);

  return (
    <div className="bg-background text-on-surface min-h-screen flex">
      <TenantSidebar activePath="/tenant/history" />
      <main className="flex-1 ml-64 min-h-screen flex flex-col">
        <TopBar />
        <section className="p-12 flex-1">
          <div className="max-w-6xl mx-auto">
            <PageHeader dateRange={dateRange} onDateRangeChange={setDateRange} />
            <StatsCards />
            <PaymentTable currentPage={currentPage} onPageChange={setCurrentPage} />
          </div>
        </section>
        <HistoryFooter />
      </main>
    </div>
  );
}

function TopBar() {
  return (
    <header className="flex items-center justify-between px-8 w-full h-16 bg-background sticky top-0 z-30">
      <div className="relative w-96">
        <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline text-lg">search</span>
        <input
          className="w-full bg-surface-container-low border-none rounded-full py-2 pl-10 pr-4 text-sm focus:ring-2 focus:ring-primary/20 transition-all"
          placeholder="Search transactions..."
          type="text"
        />
      </div>
      <div className="flex items-center gap-6">
        <button className="text-outline hover:text-primary transition-colors relative">
          <span className="material-symbols-outlined">notifications</span>
          <span className="absolute top-0 right-0 w-2 h-2 bg-error rounded-full border-2 border-white" />
        </button>
        <button className="text-outline hover:text-primary transition-colors">
          <span className="material-symbols-outlined">help_outline</span>
        </button>
      </div>
    </header>
  );
}

function PageHeader({ dateRange, onDateRangeChange }: { dateRange: string; onDateRangeChange: (v: string) => void }) {
  return (
    <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-6">
      <div>
        <h1 className="text-4xl font-extrabold text-on-surface tracking-tight mb-2">Payment History</h1>
        <p className="text-on-surface-variant max-w-md">Review your transaction ledger and track the status of your rental payments.</p>
      </div>
      <div className="flex flex-col gap-2">
        <label className="text-[10px] uppercase tracking-widest font-bold text-outline">Date Range</label>
        <div className="relative">
          <select
            value={dateRange}
            onChange={(e) => onDateRangeChange(e.target.value)}
            className="appearance-none bg-surface-container-lowest border-none rounded-lg px-4 py-3 pr-10 text-sm font-semibold shadow-sm focus:ring-2 focus:ring-primary/20 min-w-[200px]"
          >
            <option>Last 30 days</option>
            <option>Last 3 months</option>
            <option>Last 6 months</option>
            <option>All</option>
          </select>
          <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-outline">expand_more</span>
        </div>
      </div>
    </div>
  );
}

function StatsCards() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
      <div className="bg-surface-container-low p-6 rounded-xl">
        <p className="text-xs font-bold text-outline uppercase tracking-wider mb-1">Total Paid (YTD)</p>
        <p className="text-3xl font-black text-primary tracking-tight">$9,271.80</p>
      </div>
      <div className="bg-surface-container-low p-6 rounded-xl">
        <p className="text-xs font-bold text-outline uppercase tracking-wider mb-1">Next Due Date</p>
        <p className="text-3xl font-black text-tertiary-container tracking-tight">July 15</p>
      </div>
      <div className="bg-primary-container p-6 rounded-xl text-on-primary-container">
        <p className="text-xs font-bold opacity-80 uppercase tracking-wider mb-1">Active Lease</p>
        <p className="text-xl font-bold">123 Oak St Apt 4B</p>
        <p className="text-sm opacity-70">Expires: Dec 2025</p>
      </div>
    </div>
  );
}

const historyRows = [
  { date: 'Jun 15 2025', property: '123 Oak St Apt 4B', amount: '$1,545.30', status: 'Funds Transferred', badge: 'bg-primary-fixed text-on-primary-fixed-variant' },
  { date: 'May 15 2025', property: '123 Oak St Apt 4B', amount: '$1,545.30', status: 'Funds Transferred', badge: 'bg-primary-fixed text-on-primary-fixed-variant' },
  { date: 'Apr 15 2025', property: '123 Oak St Apt 4B', amount: '$1,545.30', status: 'Funds Transferred', badge: 'bg-primary-fixed text-on-primary-fixed-variant' },
  { date: 'Mar 15 2025', property: '123 Oak St Apt 4B', amount: '$1,545.30', status: 'Refund Complete', badge: 'bg-surface-container-highest text-on-surface-variant' },
  { date: 'Feb 15 2025', property: '123 Oak St Apt 4B', amount: '$1,545.30', status: 'Funds Transferred', badge: 'bg-primary-fixed text-on-primary-fixed-variant' },
];

function PaymentTable({ currentPage, onPageChange }: { currentPage: number; onPageChange: (p: number) => void }) {
  return (
    <div className="bg-surface-container-lowest rounded-2xl overflow-hidden shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-surface-container-low/50">
              <th className="px-8 py-5 text-[10px] uppercase tracking-widest font-extrabold text-outline">Date</th>
              <th className="px-8 py-5 text-[10px] uppercase tracking-widest font-extrabold text-outline">Property</th>
              <th className="px-8 py-5 text-[10px] uppercase tracking-widest font-extrabold text-outline">Amount (USD)</th>
              <th className="px-8 py-5 text-[10px] uppercase tracking-widest font-extrabold text-outline">Status</th>
              <th className="px-8 py-5 text-[10px] uppercase tracking-widest font-extrabold text-outline text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/10">
            {historyRows.map((row, i) => (
              <tr key={i} className="hover:bg-surface-container-low transition-colors group">
                <td className="px-8 py-6 font-medium text-on-surface">{row.date}</td>
                <td className="px-8 py-6 text-on-surface-variant">{row.property}</td>
                <td className="px-8 py-6 font-bold text-on-surface">{row.amount}</td>
                <td className="px-8 py-6">
                  <span className={`inline-flex items-center px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-tighter ${row.badge}`}>
                    {row.status}
                  </span>
                </td>
                <td className="px-8 py-6 text-right">
                  <button className="text-primary hover:text-primary-container opacity-0 group-hover:opacity-100 transition-opacity">
                    <span className="material-symbols-outlined">download</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {/* Pagination */}
      <div className="px-8 py-6 flex items-center justify-between bg-surface-container-low/30 border-t border-outline-variant/10">
        <p className="text-xs text-outline font-medium uppercase tracking-widest">Showing 5 of 24 records</p>
        <div className="flex items-center gap-2">
          <button
            className="p-2 rounded-lg text-outline hover:bg-surface-container-high transition-colors disabled:opacity-30"
            disabled={currentPage === 1}
            onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          >
            <span className="material-symbols-outlined">chevron_left</span>
          </button>
          <div className="flex items-center gap-1">
            {[1, 2, 3].map((p) => (
              <button
                key={p}
                onClick={() => onPageChange(p)}
                className={`w-8 h-8 rounded-lg text-xs font-bold transition-colors ${
                  currentPage === p ? 'bg-primary text-white' : 'hover:bg-surface-container-high text-on-surface'
                }`}
              >
                {p}
              </button>
            ))}
            <span className="text-outline px-1">...</span>
            <button
              onClick={() => onPageChange(5)}
              className={`w-8 h-8 rounded-lg text-xs font-bold transition-colors ${
                currentPage === 5 ? 'bg-primary text-white' : 'hover:bg-surface-container-high text-on-surface'
              }`}
            >
              5
            </button>
          </div>
          <button
            className="p-2 rounded-lg text-outline hover:bg-surface-container-high transition-colors"
            onClick={() => onPageChange(Math.min(5, currentPage + 1))}
          >
            <span className="material-symbols-outlined">chevron_right</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function HistoryFooter() {
  return (
    <footer className="flex justify-between items-center px-12 py-8 mt-auto border-t border-outline-variant/15 bg-background">
      <div className="text-[10px] uppercase tracking-[0.2em] font-bold text-outline">&copy; 2025 RentFlow Inc.</div>
      <div className="flex gap-8">
        <a className="text-[10px] uppercase tracking-widest font-bold text-outline hover:text-primary transition-colors opacity-80 hover:opacity-100" href="#">Privacy</a>
        <a className="text-[10px] uppercase tracking-widest font-bold text-outline hover:text-primary transition-colors opacity-80 hover:opacity-100" href="#">Terms</a>
        <a className="text-[10px] uppercase tracking-widest font-bold text-outline hover:text-primary transition-colors opacity-80 hover:opacity-100" href="#">Support</a>
      </div>
    </footer>
  );
}
