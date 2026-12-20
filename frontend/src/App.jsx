import { useEffect, useMemo, useRef, useState } from 'react';
import { Routes, Route, Link } from 'react-router-dom';
import {
  CalendarClock, CalendarDays, CheckCircle2, ClipboardList, ChevronRight, Clock, Gauge,
  Sparkles, StickyNote, ThumbsDown, ThumbsUp, Hourglass, ArrowUpRight, UserCircle2,
} from 'lucide-react';
import { api } from './api/client';
import Avatar from './components/Avatar';
import { untilLabel, timeAgo } from './lib/time';
import { ratingOf, ratingTier } from './lib/rating';
import { useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Shell from './components/Shell';

import Login from './pages/Login';
import ForgotPassword from './pages/ForgotPassword';
import Register from './pages/Register';
import Overview from './pages/Overview';
import JobsBrowse from './pages/JobsBrowse';
import Profile from './pages/Profile';
import MyApplications from './pages/MyApplications';
import JobPostings from './pages/JobPostings';
import Pipeline from './pages/Pipeline';
import Analytics from './pages/Analytics';
import Interviews from './pages/Interviews';
import MyDetails from './pages/MyDetails';
import Settings from './pages/Settings';
import ApplicantDashboard from './pages/ApplicantDashboard';
import SavedJobs from './pages/SavedJobs';
import MyInterviews from './pages/MyInterviews';

function Home() {
  const { user } = useAuth();
  if (user.role === 'applicant') return <ApplicantDashboard />;
  if (user.role === 'interviewer') return <InterviewerDashboard />;
  return <Overview />;
}

export default function App() {
  const { welcome, endWelcome, user, farewell, finishLogout, endFarewell } = useAuth();

  return (
    <>
      {welcome && user && <AuthSplash user={user} onDone={endWelcome} />}
      {farewell && <AuthSplash mode="goodbye" user={farewell} onMid={finishLogout} onDone={endFarewell} />}
    <Routes>
      <Route path="/login" element={<div className="animate-fade-up"><Login /></div>} />
      <Route
  path="/my-profile"
  element={
    <ProtectedRoute roles={['hr_manager', 'hiring_manager', 'interviewer']}>
      <Shell>
        <MyDetails />
      </Shell>
    </ProtectedRoute>
  }
/>
      <Route
        path="/settings"
        element={
          <ProtectedRoute>
            <Shell>
              <Settings />
            </Shell>
          </ProtectedRoute>
        }
      />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/register" element={<Register />} />

      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Shell>
              <Home />
            </Shell>
          </ProtectedRoute>
        }
      />

      <Route
        path="/browse"
        element={
          <ProtectedRoute roles={['applicant']}>
            <Shell>
              <JobsBrowse />
            </Shell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/saved"
        element={
          <ProtectedRoute roles={['applicant']}>
            <Shell>
              <SavedJobs />
            </Shell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/my-interviews"
        element={
          <ProtectedRoute roles={['applicant']}>
            <Shell>
              <MyInterviews />
            </Shell>
          </ProtectedRoute>
        }
      />

      <Route
        path="/profile"
        element={
          <ProtectedRoute roles={['applicant']}>
            <Shell>
              <Profile />
            </Shell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/applications"
        element={
          <ProtectedRoute roles={['applicant']}>
            <Shell>
              <MyApplications />
            </Shell>
          </ProtectedRoute>
        }
      />

      <Route
        path="/jobs"
        element={
          <ProtectedRoute roles={['hr_manager', 'hiring_manager']}>
            <Shell>
              <JobPostings />
            </Shell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/pipeline"
        element={
          <ProtectedRoute roles={['hr_manager', 'hiring_manager', 'interviewer']}>
            <Shell>
              <Pipeline />
            </Shell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/analytics"
        element={
          <ProtectedRoute roles={['hr_manager', 'hiring_manager']}>
            <Shell>
              <Analytics />
            </Shell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/interviews"
        element={
          <ProtectedRoute roles={['interviewer', 'hr_manager', 'hiring_manager']}>
            <Shell>
              <Interviews />
            </Shell>
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Login />} />
    </Routes>
    </>
  );
}

/* ---------- sign-in / sign-out transition ---------- */

const SPLASH_ROLES = {
  hr_manager: 'HR Manager',
  hiring_manager: 'Hiring Manager',
  interviewer: 'Interviewer',
  applicant: 'Applicant',
};

const SPLASH_CSS = `
@keyframes jp-pop { from { opacity: 0; transform: scale(.6); } to { opacity: 1; transform: scale(1); } }
@keyframes jp-ring { 0% { opacity: .7; transform: scale(1); } 100% { opacity: 0; transform: scale(1.9); } }
@keyframes jp-rise { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
@keyframes jp-bar { from { transform: scaleX(0); } to { transform: scaleX(1); } }
`;

// mode "welcome": shown after signing in.  mode "goodbye": shown when signing out.
function AuthSplash({ user, mode = 'welcome', onMid, onDone }) {
  const goodbye = mode === 'goodbye';
  const reduce =
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const total = reduce ? 700 : goodbye ? 1800 : 2200;
  const [leaving, setLeaving] = useState(false);
  const [step, setStep] = useState(0);
  const midDone = useRef(false);
  const first = user.full_name?.split(' ')[0] || 'there';
  const steps = goodbye
    ? ['Saving your session…', 'Signing you out securely…', 'See you next time!']
    : ['Securing your session…', 'Loading your workspace…', 'Almost there…'];

  // the real sign-out happens here, while the screen is covered
  function mid() {
    if (midDone.current) return;
    midDone.current = true;
    onMid?.();
  }

  useEffect(() => {
    const timers = [
      setTimeout(() => setStep(1), total * 0.35),
      setTimeout(() => setStep(2), total * 0.7),
      setTimeout(mid, total * 0.75),
      setTimeout(() => setLeaving(true), total),
      setTimeout(onDone, total + 500),
    ];
    return () => timers.forEach(clearTimeout);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function skip() {
    mid();
    setLeaving(true);
    setTimeout(onDone, 500);
  }

  const rise = (delay) => ({ animation: `jp-rise .6s ${delay}s ease-out both` });

  return (
    <div
      onClick={skip}
      className={`fixed inset-0 z-[200] flex cursor-pointer flex-col items-center justify-center overflow-hidden bg-[#0a0a0a] transition-all duration-500 ${
        leaving ? 'pointer-events-none scale-[1.03] opacity-0' : 'opacity-100'
      }`}
    >
      <style>{SPLASH_CSS}</style>

      {/* glows */}
      <div className="pointer-events-none absolute -left-40 -top-40 h-[480px] w-[480px] rounded-full bg-signal/25 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-48 -right-32 h-[420px] w-[420px] rounded-full bg-signal/15 blur-[120px]" />

      {/* brand */}
      <div className="absolute top-8 flex items-center gap-2.5" style={rise(0.1)}>
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-signal font-display text-xs font-bold text-ink-950">
          JP
        </span>
        <span className="font-display text-base font-bold text-ink-950">
          Job<span className="text-signal">Portal</span>
        </span>
      </div>

      <div className="relative flex flex-col items-center text-center">
        <div className="relative" style={{ animation: 'jp-pop .7s cubic-bezier(.2,.9,.3,1.2) both' }}>
          <span
            className="absolute inset-0 rounded-full border-2 border-signal/60"
            style={{ animation: 'jp-ring 1.6s ease-out infinite' }}
          />
          <span
            className="absolute inset-0 rounded-full border-2 border-signal/40"
            style={{ animation: 'jp-ring 1.6s ease-out .5s infinite' }}
          />
          <Avatar
            name={user.full_name}
            src={user.avatar_path}
            size={96}
            className="shadow-2xl ring-4 ring-signal/70"
          />
        </div>

        <p className="mt-8 text-xs font-bold uppercase tracking-[0.3em] text-signal" style={rise(0.25)}>
          {goodbye ? 'See you soon' : 'Welcome back'}
        </p>

        <h1 className="mt-2 font-display text-4xl font-bold text-ink-950 sm:text-5xl" style={rise(0.4)}>
          {first}
        </h1>

        <span
          className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-xs font-semibold text-ink-900/80"
          style={rise(0.55)}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-sage" />
          {goodbye ? 'Signing out' : SPLASH_ROLES[user.role] || 'Member'}
        </span>

        <div className="mt-10 w-64" style={rise(0.7)}>
          <div className="h-1 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full w-full origin-left rounded-full bg-gradient-to-r from-signal to-[#ffb26b]"
              style={{ animation: `jp-bar ${total}ms ease-in-out forwards` }}
            />
          </div>
          <p key={step} className="mt-3 text-xs text-ink-900/45" style={{ animation: 'jp-rise .35s ease-out both' }}>
            {steps[step]}
          </p>
        </div>
      </div>

      <p className="absolute bottom-8 text-[11px] text-ink-900/30">Click anywhere to skip</p>
    </div>
  );
}

/* ---------- helpers ---------- */

function greeting(date = new Date()) {
  const h = date.getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

const startOfDay = (d) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};

function dayKey(d) {
  return startOfDay(d).getTime();
}

function dayLabel(d, now) {
  const diff = Math.round((dayKey(d) - dayKey(now)) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  return new Date(d).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
}

const fmtTime = (iso) =>
  new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

const fmtDate = (iso) =>
  new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

function countdown(iso, now) {
  const ms = new Date(iso).getTime() - now;
  if (ms <= 0) return null;
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  return { d, h, m };
}

/* ---------- page ---------- */

function InterviewerDashboard() {
  const { user, token } = useAuth();
  const [interviews, setInterviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now());

  // Live clock so the countdown and "in 2 hours" labels stay fresh.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    let alive = true;
    api
      .interviews(token)
      .then((data) => alive && setInterviews(data.interviews || []))
      .catch((e) => alive && setError(e.message || 'Could not load interviews.'))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [token]);

  const firstName = user.full_name?.split(' ')[0];
  const nowDate = new Date(now);

  const data = useMemo(() => {
    const sorted = [...interviews].sort(
      (a, b) => new Date(a.interview_datetime) - new Date(b.interview_datetime)
    );
    const isDone = (iv) => ratingOf(iv) !== null;

    const upcoming = sorted.filter((iv) => new Date(iv.interview_datetime).getTime() >= now && !isDone(iv));
    const pending = sorted
      .filter((iv) => new Date(iv.interview_datetime).getTime() < now && !isDone(iv))
      .reverse(); // most recent first
    const evaluated = sorted.filter(isDone).sort(
      (a, b) =>
        new Date(b.evaluated_at || b.interview_datetime) - new Date(a.evaluated_at || a.interview_datetime)
    );

    const today = upcoming.filter((iv) => dayKey(iv.interview_datetime) === dayKey(nowDate));

    const ratings = evaluated.map(ratingOf);
    const avg = ratings.length ? Math.round(ratings.reduce((a, b) => a + b, 0) / ratings.length) : null;

    const recs = { hire: 0, hold: 0, reject: 0 };
    evaluated.forEach((iv) => {
      if (recs[iv.evaluation_recommendation] !== undefined) recs[iv.evaluation_recommendation] += 1;
    });

    // Next 7 days agenda strip
    const week = Array.from({ length: 7 }, (_, i) => {
      const d = startOfDay(nowDate);
      d.setDate(d.getDate() + i);
      const items = upcoming.filter((iv) => dayKey(iv.interview_datetime) === d.getTime());
      return { date: d, count: items.length };
    });

    // Group upcoming by day
    const groups = [];
    upcoming.slice(0, 8).forEach((iv) => {
      const label = dayLabel(iv.interview_datetime, nowDate);
      const last = groups[groups.length - 1];
      if (last && last.label === label) last.items.push(iv);
      else groups.push({ label, items: [iv] });
    });

    // Rating buckets for the little distribution chart
    const buckets = [
      { label: '1–39', min: 1, max: 39, n: 0, bar: 'bg-rust' },
      { label: '40–59', min: 40, max: 59, n: 0, bar: 'bg-signal/60' },
      { label: '60–79', min: 60, max: 79, n: 0, bar: 'bg-signal' },
      { label: '80–100', min: 80, max: 100, n: 0, bar: 'bg-sage' },
    ];
    ratings.forEach((r) => {
      const b = buckets.find((x) => r >= x.min && r <= x.max);
      if (b) b.n += 1;
    });

    return { upcoming, pending, evaluated, today, avg, recs, week, groups, buckets, next: upcoming[0] };
  }, [interviews, now]); // eslint-disable-line react-hooks/exhaustive-deps

  const maxBucket = Math.max(1, ...data.buckets.map((b) => b.n));
  const maxWeek = Math.max(1, ...data.week.map((d) => d.count));
  const totalRecs = data.recs.hire + data.recs.hold + data.recs.reject;

  return (
    <div className="animate-fade-up">
      {/* HEADER */}
      <header className="page-header">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-signal-dark">Dashboard</p>
            <h1 className="page-title">
              {greeting(nowDate)}, {firstName}
            </h1>
            <p className="page-subtitle">
              {data.today.length > 0
                ? `You have ${data.today.length} interview${data.today.length === 1 ? '' : 's'} today.`
                : data.pending.length > 0
                  ? `${data.pending.length} interview${data.pending.length === 1 ? ' is' : 's are'} waiting for your evaluation.`
                  : 'You’re all caught up. Nice work.'}
            </p>
          </div>
          <Link to="/interviews" className="btn-signal">
            <ClipboardList size={17} />
            Open interviews
          </Link>
        </div>
      </header>

      {error && (
        <div className="mb-6 rounded-xl border border-rust/40 bg-rust-light px-4 py-3 text-sm text-rust">{error}</div>
      )}

      {/* KPI CARDS */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={CalendarClock} label="Today" value={data.today.length} hint="Interviews scheduled today" />
        <Kpi icon={CalendarDays} label="Upcoming" value={data.upcoming.length} hint="All future interviews" />
        <Kpi
          icon={Hourglass}
          label="To evaluate"
          value={data.pending.length}
          hint="Done, but not rated yet"
          alert={data.pending.length > 0}
          to="/interviews"
        />
        <Kpi
          icon={Gauge}
          label="Avg. rating given"
          value={data.avg === null ? '—' : `${data.avg}%`}
          hint={`${data.evaluated.length} evaluated so far`}
          good
        />
      </div>

      {/* NEXT INTERVIEW HERO */}
      <NextInterviewCard iv={data.next} now={now} loading={loading} />

      {/* AGENDA STRIP */}
      <section className="card mb-6 p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-bold">Next 7 days</h2>
            <p className="text-xs text-ink-900/40">How busy your week looks</p>
          </div>
          <Sparkles size={16} className="text-signal-dark" />
        </div>
        <div className="grid grid-cols-7 gap-2">
          {data.week.map((d, i) => {
            const isToday = i === 0;
            return (
              <div
                key={d.date.getTime()}
                className={`flex flex-col items-center rounded-xl border px-1 py-3 transition ${
                  isToday ? 'border-signal/50 bg-signal/[0.07]' : 'border-ink-900/[0.07]'
                }`}
              >
                <span className="text-[10px] font-bold uppercase tracking-wider text-ink-900/40">
                  {d.date.toLocaleDateString(undefined, { weekday: 'short' })}
                </span>
                <span className={`mt-0.5 font-display text-lg font-bold ${isToday ? 'text-signal-dark' : 'text-ink-950'}`}>
                  {d.date.getDate()}
                </span>
                <div className="mt-2 flex h-10 w-full items-end justify-center">
                  <div
                    className={`w-3 rounded-full ${d.count ? 'bg-signal' : 'bg-ink-900/10'}`}
                    style={{ height: d.count ? `${Math.max(25, (d.count / maxWeek) * 100)}%` : '12%' }}
                  />
                </div>
                <span className="mt-1.5 text-[10px] text-ink-900/45">
                  {d.count ? `${d.count} interview${d.count === 1 ? '' : 's'}` : 'Free'}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        {/* LEFT COLUMN */}
        <div className="space-y-6">
          {/* UPCOMING AGENDA */}
          <section className="card overflow-hidden">
            <SectionHead icon={CalendarDays} title="Upcoming interviews" subtitle="Grouped by day" link="/interviews" linkLabel="View all" />
            {loading ? (
              <Empty icon={CalendarDays} title="Loading…" />
            ) : data.groups.length === 0 ? (
              <Empty icon={CalendarDays} title="No upcoming interviews" text="New schedules will show up here." />
            ) : (
              <div>
                {data.groups.map((g) => (
                  <div key={g.label}>
                    <p className="border-b border-ink-900/[0.06] bg-ink-900/[0.03] px-6 py-2 text-[11px] font-bold uppercase tracking-wider text-ink-900/45">
                      {g.label}
                    </p>
                    <div className="divide-y divide-ink-900/[0.06]">
                      {g.items.map((iv) => (
                        <InterviewRow key={iv.id} iv={iv} now={now} />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* NEEDS EVALUATION */}
          {data.pending.length > 0 && (
            <section className="card overflow-hidden border-signal/30">
              <SectionHead
                icon={Hourglass}
                title="Waiting for your evaluation"
                subtitle="These interviews already happened"
                link="/interviews"
                linkLabel="Rate now"
              />
              <div className="divide-y divide-ink-900/[0.06]">
                {data.pending.slice(0, 4).map((iv) => (
                  <Link
                    key={iv.id}
                    to="/interviews"
                    className="group flex items-center gap-4 px-6 py-4 transition hover:bg-paper"
                  >
                    <Avatar name={iv.applicant_name} src={iv.applicant_avatar_path} size={40} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink-950">{iv.applicant_name}</p>
                      <p className="truncate text-xs text-ink-900/45">{iv.job_title}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-bold text-signal-dark">{timeAgo(iv.interview_datetime)}</p>
                      <p className="mt-0.5 text-[10px] uppercase tracking-wide text-ink-900/35">Overdue</p>
                    </div>
                    <ChevronRight size={16} className="text-ink-900/20 transition group-hover:translate-x-0.5 group-hover:text-signal-dark" />
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* RIGHT COLUMN */}
        <div className="space-y-6">
          {/* INSIGHTS */}
          <section className="card p-6">
            <h2 className="font-display text-base font-bold">Your rating insights</h2>
            <p className="mt-1 text-xs text-ink-900/40">Based on {data.evaluated.length} evaluation{data.evaluated.length === 1 ? '' : 's'}</p>

            {data.evaluated.length === 0 ? (
              <p className="mt-5 text-sm text-ink-900/45">Rate your first interview to see insights here.</p>
            ) : (
              <>
                <div className="mt-5 space-y-2.5">
                  {data.buckets.map((b) => (
                    <div key={b.label} className="flex items-center gap-3">
                      <span className="w-14 font-mono text-[11px] text-ink-900/45">{b.label}</span>
                      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-ink-900/10">
                        <div
                          className={`h-full rounded-full transition-[width] duration-700 ${b.bar}`}
                          style={{ width: `${(b.n / maxBucket) * 100}%` }}
                        />
                      </div>
                      <span className="w-5 text-right font-mono text-xs text-ink-900/60">{b.n}</span>
                    </div>
                  ))}
                </div>

                <div className="mt-6 grid grid-cols-3 gap-2">
                  <RecChip icon={ThumbsUp} label="Hire" n={data.recs.hire} cls="bg-sage-light text-sage" />
                  <RecChip icon={Clock} label="Hold" n={data.recs.hold} cls="bg-signal/15 text-signal-dark" />
                  <RecChip icon={ThumbsDown} label="Reject" n={data.recs.reject} cls="bg-rust-light text-rust" />
                </div>
                {totalRecs > 0 && (
                  <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-ink-900/10">
                    <div className="bg-sage" style={{ width: `${(data.recs.hire / totalRecs) * 100}%` }} />
                    <div className="bg-signal" style={{ width: `${(data.recs.hold / totalRecs) * 100}%` }} />
                    <div className="bg-rust" style={{ width: `${(data.recs.reject / totalRecs) * 100}%` }} />
                  </div>
                )}
              </>
            )}
          </section>

          {/* RECENT EVALUATIONS */}
          <section className="card overflow-hidden">
            <SectionHead icon={CheckCircle2} title="Recent evaluations" subtitle="Your latest ratings" />
            {data.evaluated.length === 0 ? (
              <Empty icon={CheckCircle2} title="Nothing rated yet" />
            ) : (
              <div className="divide-y divide-ink-900/[0.06]">
                {data.evaluated.slice(0, 4).map((iv) => {
                  const r = ratingOf(iv);
                  const tier = ratingTier(r);
                  return (
                    <div key={iv.id} className="flex items-center gap-3 px-6 py-3.5">
                      <Avatar name={iv.applicant_name} src={iv.applicant_avatar_path} size={36} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-ink-950">{iv.applicant_name}</p>
                        <p className="truncate text-xs text-ink-900/40">{iv.job_title}</p>
                      </div>
                      <span className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-bold ${tier.chip}`}>{r}%</span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* QUICK ACTIONS */}
          <section className="card p-6">
            <h2 className="font-display text-base font-bold">Quick actions</h2>
            <p className="mt-1 text-xs text-ink-900/40">Jump to what you need</p>
            <div className="mt-5 space-y-2">
              <QuickAction to="/interviews" icon={ClipboardList} title="My interviews" description="Schedule, rate and review" />
              <QuickAction to="/pipeline" icon={ArrowUpRight} title="Browse pipeline" description="See candidates and scores" />
              <QuickAction to="/my-profile" icon={UserCircle2} title="My profile" description="Update your details" />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

/* ---------- pieces ---------- */

function NextInterviewCard({ iv, now, loading }) {
  if (loading) return null;

  if (!iv) {
    return (
      <section className="card mb-6 flex items-center gap-4 p-6">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sage-light text-sage">
          <CheckCircle2 size={22} />
        </span>
        <div>
          <p className="font-display text-base font-bold">No interviews coming up</p>
          <p className="text-xs text-ink-900/45">Enjoy the breathing room. New schedules will appear here.</p>
        </div>
      </section>
    );
  }

  const c = countdown(iv.interview_datetime, now);
  const soon = c && c.d === 0 && c.h < 1;

  return (
    <section
      className="relative mb-6 overflow-hidden rounded-2xl border border-signal/30 p-6"
      style={{ background: 'linear-gradient(135deg, rgba(255,122,26,0.16) 0%, #141414 55%)' }}
    >
      <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-4">
          <Avatar name={iv.applicant_name} src={iv.applicant_avatar_path} size={64} zoomable />
          <div className="min-w-0">
            <p className="mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-signal-dark">
              <span className={`h-1.5 w-1.5 rounded-full bg-signal ${soon ? 'animate-pulse' : ''}`} />
              Next interview · {untilLabel(iv.interview_datetime)}
            </p>
            <h2 className="truncate font-display text-xl font-bold text-ink-950">{iv.applicant_name}</h2>
            <p className="truncate text-sm text-ink-900/60">{iv.job_title}</p>
            <p className="mt-1 text-xs text-ink-900/45">
              {fmtDate(iv.interview_datetime)} · {fmtTime(iv.interview_datetime)}
            </p>
          </div>
        </div>

        {c && (
          <div className="flex gap-2">
            <TimeBox value={c.d} label="Days" />
            <TimeBox value={c.h} label="Hours" />
            <TimeBox value={c.m} label="Mins" />
          </div>
        )}
      </div>

      {iv.interview_notes && (
        <div className="mt-5 flex gap-2.5 rounded-xl border border-ink-900/10 bg-paper/60 p-3.5">
          <StickyNote size={15} className="mt-0.5 shrink-0 text-signal-dark" />
          <p className="text-sm text-ink-900/70">{iv.interview_notes}</p>
        </div>
      )}

      <div className="mt-5 flex flex-wrap gap-2">
        <Link to="/interviews" className="btn-signal">
          <ClipboardList size={16} />
          Open interview
        </Link>
        <Link to={`/pipeline?job=${iv.job_posting_id}&app=${iv.id}`} className="btn-ghost">
          View candidate
        </Link>
      </div>
    </section>
  );
}

function TimeBox({ value, label }) {
  return (
    <div className="w-[68px] rounded-xl border border-ink-900/10 bg-paper/70 py-2.5 text-center">
      <p className="font-display text-2xl font-bold leading-none text-ink-950">{String(value).padStart(2, '0')}</p>
      <p className="mt-1.5 text-[10px] font-bold uppercase tracking-wider text-ink-900/40">{label}</p>
    </div>
  );
}

function Kpi({ icon: Icon, label, value, hint, alert, good, to }) {
  const body = (
    <>
      <div className="mb-4 flex items-start justify-between">
        <div
          className={`flex h-11 w-11 items-center justify-center rounded-xl ${
            good ? 'bg-sage-light text-sage' : 'bg-signal/15 text-signal-dark'
          }`}
        >
          <Icon size={20} />
        </div>
        {alert && (
          <span className="rounded-full bg-signal/15 px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-signal-dark">
            Action needed
          </span>
        )}
      </div>
      <p className="text-xs font-bold uppercase tracking-wider text-ink-900/40">{label}</p>
      <p className={`mt-1 font-display text-3xl font-bold ${good ? 'text-sage' : 'text-ink-950'}`}>{value}</p>
      <p className="mt-2 text-xs text-ink-900/35">{hint}</p>
    </>
  );
  return to ? (
    <Link to={to} className="card card-hover block p-5">
      {body}
    </Link>
  ) : (
    <div className="card p-5">{body}</div>
  );
}

function SectionHead({ icon: Icon, title, subtitle, link, linkLabel }) {
  return (
    <div className="flex items-center justify-between border-b border-ink-900/[0.07] px-6 py-5">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-signal/15 text-signal-dark">
          <Icon size={16} />
        </div>
        <div>
          <h2 className="font-display text-base font-bold">{title}</h2>
          <p className="text-xs text-ink-900/40">{subtitle}</p>
        </div>
      </div>
      {link && (
        <Link
          to={link}
          className="flex items-center gap-1 text-xs font-bold text-ink-900 transition hover:text-signal-dark"
        >
          {linkLabel}
          <ArrowUpRight size={14} />
        </Link>
      )}
    </div>
  );
}

function InterviewRow({ iv, now }) {
  const ms = new Date(iv.interview_datetime).getTime() - now;
  const imminent = ms > 0 && ms < 3600000;
  return (
    <Link
      to="/interviews"
      className="group flex items-center gap-4 px-6 py-4 transition hover:bg-paper"
    >
      <Avatar name={iv.applicant_name} src={iv.applicant_avatar_path} size={42} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-ink-950">{iv.applicant_name}</p>
        <p className="truncate text-xs text-ink-900/45">{iv.job_title}</p>
      </div>
      <div className="text-right">
        <p className="text-xs font-bold text-ink-900">{fmtTime(iv.interview_datetime)}</p>
        <p className={`mt-0.5 text-[11px] ${imminent ? 'font-bold text-signal-dark' : 'text-ink-900/40'}`}>
          {untilLabel(iv.interview_datetime)}
        </p>
      </div>
      <ChevronRight size={16} className="text-ink-900/20 transition group-hover:translate-x-0.5 group-hover:text-signal-dark" />
    </Link>
  );
}

function RecChip({ icon: Icon, label, n, cls }) {
  return (
    <div className={`rounded-xl px-3 py-3 text-center ${cls}`}>
      <Icon size={15} className="mx-auto" />
      <p className="mt-1 font-display text-xl font-bold leading-none">{n}</p>
      <p className="mt-1 text-[10px] font-bold uppercase tracking-wide opacity-80">{label}</p>
    </div>
  );
}

function QuickAction({ to, icon: Icon, title, description }) {
  return (
    <Link
      to={to}
      className="group flex items-center gap-3 rounded-xl border border-ink-900/[0.07] p-3 transition hover:border-signal/40 hover:bg-signal/[0.04]"
    >
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-signal/10 text-signal-dark">
        <Icon size={17} />
      </div>
      <div className="flex-1">
        <p className="text-sm font-semibold text-ink-950">{title}</p>
        <p className="text-xs text-ink-900/40">{description}</p>
      </div>
      <ChevronRight size={15} className="text-ink-900/20 group-hover:translate-x-0.5 group-hover:text-signal-dark" />
    </Link>
  );
}

function Empty({ icon: Icon, title, text }) {
  return (
    <div className="px-6 py-12 text-center">
      <Icon className="mx-auto mb-3 text-ink-900/15" size={36} />
      <p className="text-sm font-semibold text-ink-900/50">{title}</p>
      {text && <p className="mt-1 text-xs text-ink-900/30">{text}</p>}
    </div>
  );
}