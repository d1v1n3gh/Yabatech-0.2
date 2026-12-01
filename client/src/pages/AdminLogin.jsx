import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { errMsg } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import AuthShell from '../components/AuthShell.jsx';
import { Alert, PasswordInput } from '../components/ui.jsx';

export default function AdminLogin() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ matricNo: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { data } = await api.post('/auth/admin/login', form);
      login(data.token, data.user);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      dark
      title="Admin login"
      subtitle="Manage courses, questions and students."
      footer={
        <Link to="/login" className="font-semibold text-brand-700 underline">
          Back to student login
        </Link>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <Alert>{error}</Alert>
        <div>
          <label className="label" htmlFor="matricNo">Admin ID</label>
          <input
            id="matricNo"
            className="input uppercase"
            autoComplete="username"
            autoCapitalize="characters"
            placeholder="e.g. ADMIN001"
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
            autoComplete="current-password"
            placeholder="Your admin password"
            value={form.password}
            onChange={set('password')}
            required
          />
        </div>
        <button className="btn btn-primary w-full" disabled={busy}>
          {busy ? 'Logging in...' : 'Log in as admin'}
        </button>
      </form>
    </AuthShell>
  );
}
