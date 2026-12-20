import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import {
  CheckCircle2,
  KeyRound,
} from 'lucide-react';

import { api } from '../api/client';

export default function ForgotPassword() {
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  const navigate = useNavigate();

  async function handleRequestCode(e) {
    e.preventDefault();
    setError('');
    setInfo('');

    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }

    setBusy(true);
    try {
      const data = await api.forgotPassword({ email });
      setInfo(data?.message || 'If that email is registered, a code has been sent.');
      setStep(2);
    } catch (err) {
      setError(err?.message || 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyCode(e) {
    e.preventDefault();
    setError('');
    setInfo('');

    if (!code.trim()) {
      setError('Please enter the 6-digit code we emailed you.');
      return;
    }

    setBusy(true);
    try {
      await api.verifyResetCode({ email, code });
      setInfo('Code verified. Choose your new password.');
      setStep(3);
    } catch (err) {
      setError(err?.message || 'Invalid or expired code.');
    } finally {
      setBusy(false);
    }
  }

  async function handleResendCode() {
    setError('');
    setInfo('');
    setBusy(true);
    try {
      const data = await api.forgotPassword({ email });
      setInfo(data?.message || 'A new code has been sent.');
    } catch (err) {
      setError(err?.message || 'Could not resend the code.');
    } finally {
      setBusy(false);
    }
  }

  async function handleResetPassword(e) {
    e.preventDefault();
    setError('');
    setInfo('');

    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      await api.resetPassword({ email, code, newPassword });
      navigate('/login', {
        replace: true,
        state: { message: 'Password updated. Please sign in with your new password.' },
      });
    } catch (err) {
      setError(err?.message || 'Could not reset your password.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-paper">

      <div className="grid min-h-screen lg:grid-cols-[0.9fr_1.1fr]">

        {/* BRAND PANEL */}
        <div className="hidden bg-ink-900 p-12 lg:flex lg:flex-col lg:justify-between xl:p-16">

          <div className="flex items-center gap-3">

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-signal font-display text-lg font-bold text-ink-950">
              Q
            </div>

            <span className="font-display text-xl font-bold text-white">
              Job Portal with HR Recruitment and Screening Platform
            </span>

          </div>

          <div>

            <p className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-signal">
              Account recovery
            </p>

            <h1 className="max-w-lg text-5xl font-bold leading-tight text-white">
              Let's get you
              <span className="block text-signal">
                back in.
              </span>
            </h1>

            <p className="mt-6 max-w-md text-sm leading-7 text-white/40">
              We'll send a verification code to your email so you can
              securely reset your password and return to your workspace.
            </p>

            <div className="mt-10 space-y-3">

              <Benefit text="Verify with a one-time email code" />
              <Benefit text="Set a new secure password" />
              <Benefit text="Sign back in right away" />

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
                <KeyRound size={22} />
              </div>

              <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-signal-dark">
                Account recovery
              </p>

              <h2 className="font-display text-3xl font-bold tracking-tight">
                Reset your password
              </h2>

              <p className="mt-2 text-sm text-ink-900/45">
                {step === 1 && "We'll email you a 6-digit verification code."}
                {step === 2 && `Enter the code we sent to ${email}.`}
                {step === 3 && 'Choose a new password for your account.'}
              </p>

            </div>

            {info && (
              <div className="mb-5 rounded-xl bg-signal/10 px-4 py-3 text-sm font-medium text-signal-dark">
                {info}
              </div>
            )}

            {error && (
              <div role="alert" className="mb-5 rounded-xl bg-rust-light px-4 py-3 text-sm text-rust">
                {error}
              </div>
            )}

            {step === 1 && (
              <form onSubmit={handleRequestCode} className="space-y-5">
                <div>
                  <label htmlFor="email" className="label">
                    Email address
                  </label>

                  <input
                    id="email"
                    className="input"
                    type="email"
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="btn-signal w-full"
                >
                  {busy ? 'Sending code…' : 'Send verification code'}
                </button>
              </form>
            )}

            {step === 2 && (
              <form onSubmit={handleVerifyCode} className="space-y-5">
                <div>
                  <label htmlFor="code" className="label">
                    Verification code
                  </label>

                  <input
                    id="code"
                    className="input text-center font-mono text-lg tracking-[0.5em]"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    autoComplete="one-time-code"
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="000000"
                  />

                  <p className="mt-1.5 text-xs text-ink-900/45">
                    Code expires in 10 minutes.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="btn-signal w-full"
                >
                  {busy ? 'Verifying…' : 'Verify code'}
                </button>

                <button
                  type="button"
                  onClick={handleResendCode}
                  disabled={busy}
                  className="w-full text-center text-xs font-semibold text-signal-dark hover:underline"
                >
                  Didn't get it? Resend code
                </button>
              </form>
            )}

            {step === 3 && (
              <form onSubmit={handleResetPassword} className="space-y-5">
                <div>
                  <label htmlFor="newPassword" className="label">
                    New password
                  </label>

                  <input
                    id="newPassword"
                    className="input"
                    type="password"
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 8 characters"
                  />
                </div>

                <div>
                  <label htmlFor="confirmPassword" className="label">
                    Confirm new password
                  </label>

                  <input
                    id="confirmPassword"
                    className="input"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="btn-signal w-full"
                >
                  {busy ? 'Saving…' : 'Reset password'}
                </button>
              </form>
            )}

            <p className="mt-6 text-center text-sm text-ink-900/45">

              Remembered it?

              <Link
                to="/login"
                className="ml-1 font-bold text-ink-900 hover:text-signal-dark"
              >
                Back to sign in
              </Link>

            </p>

          </div>

        </div>

      </div>

    </div>
  );
}

function Benefit({ text }) {
  return (
    <div className="flex items-center gap-3 text-sm text-white/60">

      <CheckCircle2
        size={17}
        className="text-signal"
      />

      {text}

    </div>
  );
}