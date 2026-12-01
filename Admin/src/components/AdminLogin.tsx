import { useState } from 'react';
import { toast } from 'sonner';
import { Loader } from './ui/loader';
import { CsButton, CsLogo } from './cs/kit';
import { Eye, EyeOff } from 'lucide-react';

interface AdminLoginProps {
  onLogin: () => void;
}

export function AdminLogin({ onLogin }: AdminLoginProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, rememberMe }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message ?? 'Login failed');
        toast.error(data.message ?? 'Login failed');
        setLoading(false);
        return;
      }
      localStorage.setItem('accessToken', data.accessToken);
      localStorage.setItem('refreshToken', data.refreshToken);
      localStorage.setItem('deviceId', data.deviceId);
      toast.success('Welcome back');
      onLogin();
    } catch (err) {
      setError('Unable to login. Please try again.');
      toast.error('Unable to login. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return <div className="admin-login">
    <section className="admin-login-art" aria-label="Wanzami cinema"><img src="/brand/cinema-still.webp" alt=""/><a href="https://www.wanzami.tv" className="admin-login-brand"><CsLogo/><span>WANZAMI</span></a><div className="admin-login-copy"><h1>Behind every<br/>great story.</h1><p>A workspace for the people bringing African stories to the screen.</p></div></section>
    <section className="admin-login-form"><div><div className="admin-login-brand"><CsLogo/><span>WANZAMI</span></div><p className="cs-label" style={{marginTop:40}}>Team workspace</p><h2>Welcome back.</h2><p>Sign in to manage your catalogue, your creators and the Wanzami experience.</p>
      <form onSubmit={handleSubmit}><div><label htmlFor="email">Email address</label><input id="email" type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} required placeholder="you@company.com"/></div><div><label htmlFor="password">Password</label><div className="admin-password-control"><input id="password" type={showPassword?'text':'password'} autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required placeholder="Enter your password"/><button type="button" onClick={()=>setShowPassword(!showPassword)} aria-label={showPassword?'Hide password':'Show password'}>{showPassword?<EyeOff size={18}/>:<Eye size={18}/>}</button></div></div>
      <label className="admin-login-remember"><input id="remember-me" type="checkbox" checked={rememberMe} onChange={e=>setRememberMe(e.target.checked)}/>Keep me signed in</label>{error&&<p className="admin-inline-error" role="alert">{error}</p>}<CsButton type="submit" variant="rust" disabled={loading}>{loading?<><Loader size={16}/>Signing in…</>:'Sign in'}</CsButton></form>
      <div className="admin-login-meta"><span>Access for authorised Wanzami staff.</span><span>Admin</span></div>
    </div></section>
  </div>;
}
