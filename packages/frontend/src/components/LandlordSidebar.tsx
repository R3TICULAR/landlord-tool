import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/auth';

const navItems = [
  { icon: 'dashboard', label: 'Dashboard', path: '/landlord' },
  { icon: 'domain', label: 'Properties', path: '/landlord/properties' },
  { icon: 'group', label: 'Tenants', path: '/landlord/tenants' },
  { icon: 'payments', label: 'Payout History', path: '/landlord/payouts' },
  { icon: 'account_balance', label: 'Bank Account', path: '/landlord/bank' },
  { icon: 'analytics', label: 'Reports', path: '/landlord/reports' },
  { icon: 'settings', label: 'Settings', path: '/landlord/settings' },
];

interface LandlordSidebarProps {
  activePath: string;
}

export default function LandlordSidebar({ activePath }: LandlordSidebarProps) {
  const { user, logout } = useAuth();
  const displayName = user?.name || 'Landlord';
  const initials = displayName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

  return (
    <aside className="h-screen w-64 fixed left-0 top-0 bg-slate-50 flex flex-col py-8 px-4 z-50">
      <div className="mb-10 px-2">
        <Link to="/" className="text-2xl font-bold tracking-tight text-blue-900 font-headline">RentFlow</Link>
        <p className="text-[10px] uppercase tracking-widest text-slate-500 font-medium mt-1">Management Portal</p>
      </div>
      <nav className="flex-1 space-y-1">
        {navItems.map((item) => {
          const isActive = activePath === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              className={cn(
                'flex items-center gap-3 px-4 py-3 transition-all duration-200',
                isActive
                  ? 'text-blue-900 font-bold border-r-4 border-blue-900 bg-blue-50/50'
                  : 'text-slate-500 hover:text-blue-900 hover:bg-blue-50/50',
              )}
            >
              <span className="material-symbols-outlined">{item.icon}</span>
              <span className="text-sm font-medium">{item.label}</span>
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto px-2 pt-6 border-t border-slate-200/50">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-primary-container flex items-center justify-center text-white font-bold text-sm">{initials}</div>
          <div>
            <p className="text-sm font-bold text-blue-900">{displayName}</p>
            <p className="text-[10px] text-slate-500 uppercase">Landlord</p>
          </div>
        </div>
        <button onClick={logout} className="mt-4 w-full text-xs text-slate-500 hover:text-error transition-colors font-medium text-left px-1">
          Sign out
        </button>
      </div>
    </aside>
  );
}
