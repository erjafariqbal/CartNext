import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { authAPI } from '../api.js';
import { useAuthStore } from '../store.js';
import { errorText } from '../format.js';
import { AuthShell } from './Login.jsx';

export default function Register() {
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const login = useAuthStore((s) => s.login);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (f.password !== f.confirm) return setError('Passwords do not match');
    if (!/^(?=.*[A-Za-z])(?=.*\d).{8,72}$/.test(f.password)) return setError('Password needs 8+ characters with at least one letter and one number');
    setLoading(true);
    try {
      const { data } = await authAPI.register({ name: f.name, email: f.email, password: f.password, ...(f.phone ? { phone: f.phone } : {}) });
      login(data.token, data.user);
      const from = typeof location.state?.from === 'string' && location.state.from.startsWith('/') && !location.state.from.startsWith('//') ? location.state.from : '/';
      navigate(from, { replace: true });
    } catch (err) {
      setError(errorText(err, 'Sign up failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Looks like you're new here!" text="Sign up to start shopping. Use code WELCOME10 on your first order.">
      <form onSubmit={submit} className="space-y-3">
        <div><label className="label" htmlFor="name">Full name</label><input id="name" className="input" required maxLength={60} autoComplete="name" value={f.name} onChange={set('name')} /></div>
        <div><label className="label" htmlFor="remail">Email</label><input id="remail" className="input" type="email" required autoComplete="email" value={f.email} onChange={set('email')} /></div>
        <div><label className="label" htmlFor="phone">Mobile number (optional)</label><input id="phone" className="input" inputMode="numeric" maxLength={10} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, '') })} /></div>
        <div><label className="label" htmlFor="rpass">Password</label><input id="rpass" className="input" type="password" required autoComplete="new-password" value={f.password} onChange={set('password')} /></div>
        <div><label className="label" htmlFor="rconfirm">Confirm password</label><input id="rconfirm" className="input" type="password" required autoComplete="new-password" value={f.confirm} onChange={set('confirm')} /></div>
        <p className="text-xs text-slate-500">At least 8 characters, with a letter and a number.</p>
        {error && <p className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <button disabled={loading} className="btn-coral w-full py-3">{loading ? 'Creating account…' : 'Continue'}</button>
        <p className="text-center text-sm">Existing user? <Link to="/login" state={location.state} className="font-semibold text-brand-700">Log in</Link></p>
      </form>
    </AuthShell>
  );
}
