import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { errMsg } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import AuthShell from '../components/AuthShell.jsx';
import { Alert, PasswordInput } from '../components/ui.jsx';

export default function Register() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    fullName: '',
    matricNo: '',
    email: '',
    department: 'Computer Science',
    password: '',
    confirm: '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 6) return setError('Password must be at least 6 characters');
    if (form.password !== form.confirm) return setError('Passwords do not match');
    setBusy(true);
    try {
      const { confirm, ...payload } = form;
      const { data } = await api.post('/auth/register', payload);
      login(data.token, data.user);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="Register once, then practise as often as you like."
      footer={
        <>
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-brand-700 underline">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <Alert>{error}</Alert>
        <div>
          <label className="label" htmlFor="fullName">Full name</label>
          <input
            id="fullName"
            className="input"
            autoComplete="name"
            placeholder="Your full name"
            value={form.fullName}
            onChange={set('fullName')}
            required
          />
        </div>
        <div>
          <label className="label" htmlFor="matricNo">Matric number</label>
          <input
            id="matricNo"
            className="input uppercase"
            autoCapitalize="characters"
            placeholder="e.g. F/ND/24/3210001"
            value={form.matricNo}
            onChange={set('matricNo')}
            required
          />
        </div>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            className="input"
            autoComplete="email"
            placeholder="e.g. name@gmail.com"
            value={form.email}
            onChange={set('email')}
            required
          />
        </div>
        <div>
          <label className="label" htmlFor="department">Department</label>
          <input
            id="department"
            className="input"
            placeholder="e.g. Computer Science"
            value={form.department}
            onChange={set('department')}
          />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <PasswordInput
            id="password"
            className="input"
            autoComplete="new-password"
            placeholder="At least 6 characters"
            value={form.password}
            onChange={set('password')}
            required
          />
        </div>
        <div>
          <label className="label" htmlFor="confirm">Confirm password</label>
          <PasswordInput
            id="confirm"
            className="input"
            autoComplete="new-password"
            placeholder="Type your password again"
            value={form.confirm}
            onChange={set('confirm')}
            required
          />
        </div>
        <button className="btn btn-primary w-full" disabled={busy}>
          {busy ? 'Creating account...' : 'Create account'}
        </button>
      </form>
    </AuthShell>
  );
}
