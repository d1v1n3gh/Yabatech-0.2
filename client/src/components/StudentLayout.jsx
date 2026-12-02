import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { Icon, Logo } from './ui.jsx';

const links = [
  { to: '/dashboard', label: 'Dashboard', icon: 'home', end: true },
  { to: '/take-test', label: 'Take Test', icon: 'play' },
  { to: '/exam', label: 'Exam', icon: 'clock' },
  { to: '/theory', label: 'Theory', icon: 'pencil' },
  { to: '/history', label: 'History', icon: 'chart' },
];

export default function StudentLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/', { replace: true });
  };

  return (
    <div className="min-h-screen pb-24 md:pb-0">
      <header className="sticky top-0 z-30 bg-brand-800 text-white shadow">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
          <Logo />
          <nav className="hidden items-center gap-1 md:flex">
            {links.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.end}
                className={({ isActive }) =>
                  `flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
                    isActive ? 'bg-white text-brand-800' : 'text-brand-100 hover:bg-brand-700'
                  }`
                }
              >
                <Icon name={l.icon} className="h-4 w-4" />
                {l.label}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <div className="hidden text-right leading-tight sm:block">
              <div className="max-w-[10rem] truncate text-sm font-semibold">{user?.fullName}</div>
              <div className="text-xs text-brand-100">{user?.matricNo}</div>
            </div>
            <button
              onClick={handleLogout}
              className="hidden min-h-[40px] items-center gap-2 rounded-lg bg-brand-700 px-3 text-sm font-semibold hover:bg-brand-600 md:flex"
            >
              <Icon name="logout" className="h-4 w-4" /> Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-5 sm:py-8">
        <Outlet />
      </main>

      <footer className="mx-auto max-w-5xl px-4 pb-6 text-center text-xs text-slate-400">
        Built by Divine Akpan James ·{' '}
        <Link to="/about" className="font-semibold text-brand-700">
          About &amp; contact
        </Link>
      </footer>

      {/* Mobile bottom tab bar - big tap targets */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
        {links.map((l) => (
          <NavLink
            key={l.to}
            to={l.to}
            end={l.end}
            className={({ isActive }) =>
              `flex min-h-[64px] flex-col items-center justify-center gap-1 text-xs font-semibold ${
                isActive ? 'text-brand-700' : 'text-slate-500'
              }`
            }
          >
            <Icon name={l.icon} className="h-6 w-6" />
            {l.label}
          </NavLink>
        ))}
        <button
          onClick={handleLogout}
          className="flex min-h-[64px] flex-col items-center justify-center gap-1 text-xs font-semibold text-slate-500"
        >
          <Icon name="logout" className="h-6 w-6" />
          Logout
        </button>
      </nav>
    </div>
  );
}
