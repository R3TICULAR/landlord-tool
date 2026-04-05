import { Link, useLocation } from 'react-router-dom';

const navLinks = [
  { label: 'Features', path: '/#features' },
  { label: 'Pricing', path: '/pricing' },
  { label: 'About', path: '/about' },
];

export default function PublicNav() {
  const location = useLocation();

  return (
    <nav className="fixed top-0 w-full z-[100] bg-white/80 backdrop-blur-xl shadow-sm">
      <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
        <Link to="/" className="text-2xl font-black text-blue-900 tracking-tighter font-headline">
          RentFlow
        </Link>
        <div className="hidden md:flex items-center gap-8 font-headline font-bold text-sm tracking-tight">
          {navLinks.map((link) => {
            const isActive =
              link.path === location.pathname ||
              (link.path === '/#features' && location.pathname === '/');
            return (
              <Link
                key={link.path}
                to={link.path}
                className={
                  isActive
                    ? 'text-blue-900 font-extrabold border-b-2 border-blue-900 pb-1'
                    : 'text-slate-600 font-medium hover:text-blue-900 transition-colors'
                }
              >
                {link.label}
              </Link>
            );
          })}
        </div>
        <div className="flex items-center gap-4">
          <Link
            to="/login"
            className="text-slate-600 font-medium hover:text-blue-900 px-4 py-2 text-sm transition-all"
          >
            Log In
          </Link>
          <Link
            to="/register/landlord"
            className="btn-primary-gradient text-white px-6 py-2.5 rounded-lg font-bold text-sm active:scale-95 duration-150 ease-in-out shadow-lg shadow-primary/20"
          >
            Get Started
          </Link>
        </div>
      </div>
    </nav>
  );
}
