import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { PageLoader } from './ui.jsx';

const homeFor = (user) => (user.role === 'admin' ? '/admin' : '/dashboard');

// Only lets in logged-in users with the right role. A student who types an /admin URL
// is sent back to their dashboard (and the API rejects them too - see requireRole on the server).
export function Protected({ role, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <PageLoader />;
  if (!user) return <Navigate to={role === 'admin' ? '/admin/login' : '/login'} state={{ from: location }} replace />;
  if (user.role !== role) return <Navigate to={homeFor(user)} replace />;
  return children;
}

// Login / register pages: skip them if already signed in
export function GuestOnly({ admin = false, children }) {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (user && (user.role === 'admin' || !admin)) return <Navigate to={homeFor(user)} replace />;
  return children;
}
