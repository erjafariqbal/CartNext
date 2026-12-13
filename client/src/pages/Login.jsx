import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { authAPI } from '../api.js';
import { useAuthStore } from '../store.js';
import { errorText } from '../format.js';

export function AuthShell({ title, text, children }) {
  return (
    <div className="mx-auto my-8 grid max-w-3xl overflow-hidden rounded-lg bg-white shadow-sm md:grid-cols-[2fr_3fr]">
      <div className="flex flex-col justify-between bg-brand-600 p-8 text-white">
        <div><h1 className="text-2xl font-bold">{title}</h1><p className="mt-3 text-sm text-brand-100">{text}</p></div>
        <img src="/favicon.svg" alt="" className="mt-8 h-20 w-20 opacity-90" />
      </div>
      <div className="p-8">{children}</div>
    </div>
  );
}

export default function Login() {
  const [f, setF] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const login = useAuthStore((s) => s.login);
  // Only allow same-site relative paths as the post-login destination (no open redirects).
  const from = typeof location.state?.from === 'string' && location.state.from.startsWith('/') && !location.state.from.startsWith('//') ? location.state.from : '/';

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await authAPI.login(f.email, f.password);
      login(data.token, data.user);
      navigate(from, { replace: true });
    } catch (err) {
      setError(errorText(err, 'Login failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Login" text="Get access to your orders, wishlist and recommendations.">
      <form onSubmit={submit} className="space-y-4">
        <div><label className="label" htmlFor="email">Email</label><input id="email" className="input" type="email" autoComplete="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
        <div><label className="label" htmlFor="password">Password</label><input id="password" className="input" type="password" autoComplete="current-password" required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></div>
        {error && <p className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <button disabled={loading} className="btn-coral w-full py-3">{loading ? 'Logging in…' : 'Login'}</button>
        <p className="text-center text-sm">New to CartNest? <Link to="/register" state={location.state} className="font-semibold text-brand-700">Create an account</Link></p>
      </form>
    </AuthShell>
  );
}
