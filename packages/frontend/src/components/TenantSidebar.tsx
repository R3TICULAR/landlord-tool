import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/auth';

const navItems = [
  { icon: 'dashboard', label: 'Dashboard', path: '/tenant' },
  { icon: 'payments', label: 'Pay Rent', path: '/tenant/pay' },
  { icon: 'history', label: 'Payment History', path: '/tenant/history' },
  { icon: 'event_repeat', label: 'Recurring Payments', path: '/tenant/recurring' },
  { icon: 'credit_card', label: 'Payment Methods', path: '/tenant/methods' },
  { icon: 'settings', label: 'Settings', path: '/tenant/settings' },
];

interface TenantSidebarProps {
  activePath: string;
}

export default function TenantSidebar({ activePath }: TenantSidebarProps) {
  const { user, logout } = useAuth();
  const displayName = user?.name || 'Tenant';

  return (
    <aside className="h-screen w-64 fixed left-0 top-0 bg-slate-50 flex flex-col p-4 gap-2 border-r border-outline-variant/15">
      <div className="mb-8 px-4 flex items-center gap-2">
        <Link to="/" className="font-headline text-xl font-black text-blue-900 tracking-tighter">RentFlow</Link>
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
                  ? 'bg-blue-100 text-blue-900 rounded-lg font-bold translate-x-1'
                  : 'text-slate-500 hover:text-blue-900 hover:bg-blue-50',
              )}
            >
              <span className="material-symbols-outlined">{item.icon}</span>
              <span className="font-label text-sm">{item.label}</span>
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto p-4 bg-surface-container-low rounded-xl">
        <Link to="/tenant/pay" className="block w-full btn-primary-gradient text-white font-bold py-3 rounded-lg shadow-sm active:scale-95 transition-all text-sm text-center">
          Pay Rent Now
        </Link>
      </div>
    </aside>
  );
}
