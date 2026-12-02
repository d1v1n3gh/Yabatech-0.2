import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { Icon, Logo } from './ui.jsx';

const tabs = [
  { to: '/admin', label: 'Dashboard', icon: 'grid', end: true },
  { to: '/admin/questions', label: 'Questions', icon: 'question' },
  { to: '/admin/theory', label: 'Theory', icon: 'pencil' },
  { to: '/admin/courses', label: 'Courses', icon: 'book' },
  { to: '/admin/users', label: 'Students', icon: 'users' },
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/admin/login', { replace: true });
  };

  return (
    <div className="min-h-screen">
      <header className="bg-brand-900 text-white shadow">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <Logo subtitle="Admin Panel" />
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-brand-100 sm:block">{user?.fullName}</span>
            <button
              onClick={handleLogout}
              className="flex min-h-[40px] items-center gap-2 rounded-lg bg-brand-700 px-3 text-sm font-semibold hover:bg-brand-600"
            >
              <Icon name="logout" className="h-4 w-4" /> Logout
            </button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-3 pb-2">
          {tabs.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              end={t.end}
              className={({ isActive }) =>
                `flex min-h-[44px] shrink-0 items-center gap-2 rounded-lg px-4 text-sm font-semibold transition ${
                  isActive ? 'bg-white text-brand-800' : 'text-brand-100 hover:bg-brand-800'
                }`
              }
            >
              <Icon name={t.icon} className="h-4 w-4" />
              {t.label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-5 sm:py-8">
        <Outlet />
      </main>
    </div>
  );
}
