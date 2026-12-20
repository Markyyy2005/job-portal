import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  LogIn,
} from 'lucide-react';

import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
const FACEBOOK_APP_ID = import.meta.env.VITE_FACEBOOK_APP_ID;

// Set to true if you ever want the demo-account shortcuts back on the login page.
const SHOW_DEMO_ACCOUNTS = false;

const DEMO_ACCOUNTS = [
  {
    role: 'HR Manager',
    email: 'oplegerms@gmail.com',
    password: 'quickhrarsp1',
  },
  {
    role: 'Hiring Manager',
    email: 'ricobusbuscapua@gmail.com',
    password: 'quickhrarsp2',
  },
  {
    role: 'Interviewer',
    email: 'jaslenelaride@gmail.com',
    password: 'quickhrarsp3',
  },
  {
    role: 'Applicant',
    email: 'malnegromarkluiz19@gmail.com',
    password: 'quickarsp4',
  },
];

function loadScript(src, id) {
  return new Promise((resolve, reject) => {
    if (document.getElementById(id)) return resolve();
    const s = document.createElement('script');
    s.id = id;
    s.src = src;
    s.async = true;
    s.defer = true;
    s.onload = resolve;
    s.onerror = () => reject(new Error('Failed to load ' + src));
    document.body.appendChild(s);
  });
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"/>
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
      <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.1-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/>
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#1877F2"
        d="M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0 0 24 12z"
      />
    </svg>
  );
}

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();
  const googleBtnRef = useRef(null);

  async function handleSubmit(e) {
    e.preventDefault();

    setError('');

    const formData = new FormData(e.currentTarget);

    const formEmail = String(formData.get('email') || '').trim();
    const formPassword = String(formData.get('password') || '');

    if (!formEmail || !formPassword) {
      setError('Please enter both your email and password.');
      return;
    }

    setBusy(true);

    try {
      const data = await api.login(formEmail, formPassword);

      if (!data?.token || !data?.user) {
        throw new Error('Login succeeded but the server returned an invalid response.');
      }

      login(data.token, data.user);

      navigate('/', { replace: true });
    } catch (err) {
      console.error('JobPortal login error:', err);
      setError(err?.message || 'Unable to sign in. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function finishSocialLogin(promise) {
    setError('');
    setBusy(true);
    try {
      const data = await promise;
      if (!data?.token || !data?.user) {
        throw new Error('Sign-in succeeded but the server returned an invalid response.');
      }
      login(data.token, data.user);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err?.message || 'Unable to sign in. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  // Google Identity Services: renders Google's official button.
  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    let cancelled = false;

    loadScript('https://accounts.google.com/gsi/client', 'google-gsi')
      .then(() => {
        if (cancelled || !window.google || !googleBtnRef.current) return;
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: (response) =>
            finishSocialLogin(api.loginWithGoogle(response.credential)),
        });
        window.google.accounts.id.renderButton(googleBtnRef.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'pill',
          width: googleBtnRef.current.offsetWidth || 400,
        });
      })
      .catch(() => setError('Could not load Google sign-in.'));

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleFacebook() {
    if (!FACEBOOK_APP_ID) {
      setError('Facebook sign-in is not configured yet (missing VITE_FACEBOOK_APP_ID).');
      return;
    }
    try {
      await loadScript('https://connect.facebook.net/en_US/sdk.js', 'facebook-sdk');
      if (!window.__fbInit) {
        window.FB.init({ appId: FACEBOOK_APP_ID, cookie: true, xfbml: false, version: 'v20.0' });
        window.__fbInit = true;
      }
      window.FB.login(
        (response) => {
          if (response?.authResponse?.accessToken) {
            finishSocialLogin(api.loginWithFacebook(response.authResponse.accessToken));
          } else {
            setError('Facebook sign-in was cancelled.');
          }
        },
        { scope: 'public_profile,email' }
      );
    } catch {
      setError('Could not load Facebook sign-in.');
    }
  }

  function useDemoAccount(account) {
    setEmail(account.email);
    setPassword(account.password);
    setError('');
  }

  return (
    <div className="min-h-screen bg-paper">

      <div className="grid min-h-screen lg:grid-cols-[0.9fr_1.1fr]">

        {/* BRAND PANEL */}
        <div className="hidden bg-ink-900 p-12 lg:flex lg:flex-col lg:justify-between xl:p-16">

          <div className="flex items-center gap-3">

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-signal font-display text-lg font-bold text-ink-950">
              JP
            </div>

            <span className="font-display text-xl font-bold text-white">
              Job Portal with HR Recruitment and Screening Platform
            </span>

          </div>

          <div>

            <p className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-signal">
              Welcome back
            </p>

            <h1 className="max-w-lg text-5xl font-bold leading-tight text-white">
              Pick up right
              <span className="block text-signal">
                where you left off.
              </span>
            </h1>

            <p className="mt-6 max-w-md text-sm leading-7 text-white/40">
              Sign in to manage job postings, review applicants, and move
              candidates through your recruitment pipeline.
            </p>

            <div className="mt-10 space-y-3">

              <Benefit text="Manage postings and pipelines" />
              <Benefit text="Review and score applicants" />
              <Benefit text="Coordinate interviews with your team" />

            </div>

          </div>

          <p className="text-xs text-white/20">
            Job Portal with HR Recruitment and Screening Platform
          </p>

        </div>

        {/* FORM */}
        <div className="flex items-center justify-center px-5 py-12 sm:px-8">

          <div className="w-full max-w-md">

            <div className="mb-8">

              <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-signal/15 text-signal-dark">
                <LogIn size={22} />
              </div>

              <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-signal-dark">
                Welcome back
              </p>

              <h2 className="font-display text-3xl font-bold tracking-tight">
                Sign in to Job Portal
              </h2>

              <p className="mt-2 text-sm text-ink-900/45">
                Access your recruitment workspace.
              </p>

            </div>

            <form
              onSubmit={handleSubmit}
              autoComplete="on"
              className="space-y-5"
            >

              <div>
                <label htmlFor="email" className="label">
                  Email address
                </label>

                <input
                  id="email"
                  name="email"
                  className="input"
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="password" className="label mb-0">
                    Password
                  </label>

                  <span className="text-xs text-ink-900/30">
                    Secure login
                  </span>
                </div>

                <div className="relative">
                  <input
                    id="password"
                    name="password"
                    className="input pr-10"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-900/40 hover:text-ink-900/70"
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>

                <div className="mt-1.5 text-right">
                  <Link
                    to="/forgot-password"
                    className="text-xs font-semibold text-signal-dark hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl bg-rust-light px-4 py-3 text-sm text-rust"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="btn-signal w-full"
              >
                {busy ? (
                  'Signing in…'
                ) : (
                  <>
                    Sign in
                    <ArrowRight size={17} />
                  </>
                )}
              </button>

            </form>

            {/* SOCIAL SIGN-IN */}
            <div className="my-6 flex items-center gap-3">
              <div className="h-px flex-1 bg-ink-900/10" />
              <span className="text-xs font-semibold uppercase tracking-wide text-ink-900/35">
                or continue with
              </span>
              <div className="h-px flex-1 bg-ink-900/10" />
            </div>

            <div className="space-y-3">
              {GOOGLE_CLIENT_ID ? (
                <div ref={googleBtnRef} className="flex w-full justify-center" />
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    setError('Google sign-in is not configured yet (missing VITE_GOOGLE_CLIENT_ID).')
                  }
                  className="flex w-full items-center justify-center gap-3 rounded-xl border border-ink-900/15 bg-white px-4 py-3 text-sm font-semibold text-ink-900 transition hover:border-ink-900/30 hover:shadow-sm"
                >
                  <GoogleIcon />
                  Continue with Google
                </button>
              )}

              <button
                type="button"
                onClick={handleFacebook}
                disabled={busy}
                className="flex w-full items-center justify-center gap-3 rounded-xl border border-ink-900/15 bg-white px-4 py-3 text-sm font-semibold text-ink-900 transition hover:border-ink-900/30 hover:shadow-sm disabled:opacity-60"
              >
                <FacebookIcon />
                Continue with Facebook
              </button>
            </div>

            <p className="mt-6 text-center text-sm text-ink-900/45">

              New applicant?

              <Link
                to="/register"
                className="ml-1 font-bold text-ink-900 hover:text-signal-dark"
              >
                Create an account
              </Link>

            </p>

            {/* Demo accounts */}
            {SHOW_DEMO_ACCOUNTS && (
              <div className="mt-8 rounded-2xl border border-ink-900/10 bg-white p-5 shadow-sm">

                <div className="mb-4">
                  <p className="text-sm font-bold text-ink-950">
                    Demo accounts
                  </p>

                  <p className="mt-1 text-xs text-ink-900/45">
                    Click an account to fill the login form automatically.
                  </p>
                </div>

                <div className="space-y-2">
                  {DEMO_ACCOUNTS.map((account) => (
                    <button
                      key={account.email}
                      type="button"
                      onClick={() => useDemoAccount(account)}
                      className="flex w-full items-center justify-between rounded-xl border border-ink-900/10 bg-paper px-4 py-3 text-left transition hover:-translate-y-0.5 hover:border-signal hover:shadow-sm"
                    >
                      <span>
                        <span className="block text-xs font-semibold uppercase tracking-wide text-ink-900/45">
                          {account.role}
                        </span>

                        <span className="mt-0.5 block font-mono text-xs text-ink-900/75">
                          {account.email}
                        </span>
                      </span>

                      <span className="text-lg text-ink-900/30">
                        →
                      </span>
                    </button>
                  ))}
                </div>

                <p className="mt-4 text-center text-xs text-ink-900/40">
                  Demo password:{' '}
                  <span className="font-mono font-semibold text-signal-dark"></span>
                </p>
              </div>
            )}

          </div>

        </div>

      </div>

    </div>
  );
}

function Benefit({ text }) {
  return (
    <div className="flex items-center gap-3 text-sm text-white/60">

      <CheckCircle2 size={17} className="text-signal" />

      {text}

    </div>
  );
}