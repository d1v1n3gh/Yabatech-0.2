import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import api, { errMsg } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import AuthShell from '../components/AuthShell.jsx';
import { Alert, PasswordInput } from '../components/ui.jsx';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ matricNo: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { data } = await api.post('/auth/login', form);
      login(data.token, data.user);
      const from = location.state?.from?.pathname;
      navigate(from && from !== '/login' && from !== '/' ? from : '/dashboard', { replace: true });
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in with your matric number to practise past questions."
      footer={
        <>
          New here?{' '}
          <Link to="/register" className="font-semibold text-brand-700 underline">
            Create an account
          </Link>
          <div className="mt-3">
            <Link to="/admin/login" className="text-xs text-slate-400 hover:text-slate-600">
              Admin login
            </Link>
          </div>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <Alert>{error}</Alert>
        <div>
          <label className="label" htmlFor="matricNo">Matric number</label>
          <input
            id="matricNo"
            className="input uppercase"
            placeholder="e.g. F/ND/24/3210001"
            autoComplete="username"
            autoCapitalize="characters"
            value={form.matricNo}
            onChange={set('matricNo')}
            required
          />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <PasswordInput
            id="password"
            className="input"
            placeholder="Your password"
            autoComplete="current-password"
            value={form.password}
            onChange={set('password')}
            required
          />
        </div>
        <button className="btn btn-primary w-full" disabled={busy}>
          {busy ? 'Logging in...' : 'Log in'}
        </button>
      </form>
    </AuthShell>
  );
}
