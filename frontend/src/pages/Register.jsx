import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import {
  ArrowRight,
  CheckCircle2,
  UserPlus,
} from 'lucide-react';

import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function Register() {
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
  });

  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  function update(field, value) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();

    setError('');
    setBusy(true);

    try {
      const { token, user } = await api.register({
        ...form,
        role: 'applicant',
      });

      login(token, user);
      navigate('/');
    } catch (err) {
      setError(err.message);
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
              Join the talent network
            </p>

            <h1 className="max-w-lg text-5xl font-bold leading-tight text-white">
              Your next opportunity
              <span className="block text-signal">
                starts here.
              </span>
            </h1>

            <p className="mt-6 max-w-md text-sm leading-7 text-white/40">
              Create your applicant profile and explore opportunities
              managed through the JobPortal recruitment platform.
            </p>

            <div className="mt-10 space-y-3">

              <Benefit text="Browse open positions" />
              <Benefit text="Submit applications online" />
              <Benefit text="Track your recruitment progress" />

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
                <UserPlus size={22} />
              </div>

              <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-signal-dark">
                Applicant registration
              </p>

              <h2 className="font-display text-3xl font-bold tracking-tight">
                Create your account
              </h2>

              <p className="mt-2 text-sm text-ink-900/45">
                It only takes a minute to get started.
              </p>

            </div>

            <form
              onSubmit={handleSubmit}
              className="space-y-5"
            >

              <div>
                <label className="label">
                  Full name
                </label>

                <input
                  className="input"
                  required
                  value={form.full_name}
                  onChange={(e) =>
                    update('full_name', e.target.value)
                  }
                  placeholder="Juan Dela Cruz"
                />
              </div>

              <div>
                <label className="label">
                  Email address
                </label>

                <input
                  className="input"
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) =>
                    update('email', e.target.value)
                  }
                  placeholder="juan@example.com"
                />
              </div>

              <div>
                <label className="label">
                  Password
                </label>

                <input
                  className="input"
                  type="password"
                  required
                  minLength={8}
                  value={form.password}
                  onChange={(e) =>
                    update('password', e.target.value)
                  }
                  placeholder="At least 8 characters"
                />
              </div>

              {error && (
                <div className="rounded-xl bg-rust-light px-4 py-3 text-sm text-rust">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="btn-signal w-full"
              >
                {busy ? (
                  'Creating account…'
                ) : (
                  <>
                    Create applicant account
                    <ArrowRight size={17} />
                  </>
                )}
              </button>

            </form>

            <div className="mt-6 flex items-start gap-3 rounded-xl bg-sage-light p-4">

              <CheckCircle2
                size={17}
                className="mt-0.5 shrink-0 text-sage"
              />

              <p className="text-xs leading-5 text-sage">
                Your account will be created with the Applicant role.
                You can then browse and apply for available positions.
              </p>

            </div>

            <p className="mt-6 text-center text-sm text-ink-900/45">

              Already have an account?

              <Link
                to="/login"
                className="ml-1 font-bold text-ink-900 hover:text-signal-dark"
              >
                Sign in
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