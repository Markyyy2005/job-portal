import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bookmark,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  Circle,
  ClipboardList,
  LayoutDashboard,
  MapPin,
  Sparkles,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import Badge from '../components/Badge';
import { jobMatch, profileStrength, profileText } from '../lib/applicant';
import { CHIP, EMPLOYMENT_TYPES, WORK_SETUPS, formatSalary, labelOf } from '../lib/jobs';
import { timeAgo, untilLabel } from '../lib/time';

function StatCard({ to, icon: Icon, tint, label, value }) {
  return (
    <Link to={to} className="card group block p-4 transition hover:shadow-md">
      <div className={`mb-3 flex h-9 w-9 items-center justify-center rounded-lg ${tint}`}>
        <Icon size={16} />
      </div>
      <p className="font-display text-2xl font-bold text-ink-950">{value}</p>
      <p className="flex items-center justify-between text-xs font-semibold text-ink-900/45">
        {label}
        <ArrowRight size={13} className="opacity-0 transition group-hover:opacity-100" />
      </p>
    </Link>
  );
}

function Panel({ title, action, children }) {
  return (
    <section className="card p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="font-display text-base font-semibold text-ink-950">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export default function ApplicantDashboard() {
  const { token, user } = useAuth();
  const [data, setData] = useState(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api.myApplications(token).catch(() => ({ applications: [] })),
      api.listJobs(token).catch(() => ({ jobs: [] })),
      api.myProfile(token).catch(() => ({ profile: null })),
      api.myResumes(token).catch(() => ({ resumes: [] })),
      api.savedJobs(token).catch(() => ({ job_ids: [] })),
    ]).then(([a, j, p, r, s]) => {
      if (cancelled) return;
      setData({
        apps: a.applications || [],
        jobs: (j.jobs || []).filter((x) => x.status === 'open'),
        profile: p.profile,
        resumes: r.resumes || [],
        savedIds: s.job_ids || [],
      });
    });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const view = useMemo(() => {
    if (!data) return null;
    const now = Date.now();
    const appliedIds = new Set(data.apps.map((a) => a.job_posting_id));

    const upcoming = data.apps
      .filter((a) => a.interview_datetime && a.status !== 'rejected' && new Date(a.interview_datetime).getTime() >= now - 3600000)
      .sort((x, y) => new Date(x.interview_datetime) - new Date(y.interview_datetime));

    const text = profileText(data.profile);
    const recommended = data.jobs
      .filter((j) => !appliedIds.has(j.id))
      .map((j) => ({ job: j, match: jobMatch(j, text) }))
      .sort((x, y) => (y.match?.percent ?? -1) - (x.match?.percent ?? -1))
      .slice(0, 3);

    const recent = [...data.apps].sort((x, y) => new Date(y.updated_at) - new Date(x.updated_at)).slice(0, 4);
    const inProgress = data.apps.filter((a) => !['hired', 'rejected'].includes(a.status)).length;

    return {
      upcoming,
      recommended,
      recent,
      inProgress,
      hasProfileText: Boolean(text),
      strength: profileStrength(data.profile, data.resumes, user),
    };
  }, [data, user]);

  if (!data || !view) return <p className="text-sm text-ink-900/50">Loading your dashboard&hellip;</p>;

  const missing = view.strength.items.filter((i) => !i.done);

  return (
    <div className="animate-fade-up">
      <header className="mb-6 flex items-start gap-3.5">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-ink-900 text-signal">
          <LayoutDashboard size={20} />
        </div>
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">Your applications, interviews and job matches in one place.</p>
        </div>
      </header>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard to="/applications" icon={ClipboardList} tint="bg-signal/15 text-signal-dark" label="Applications in progress" value={view.inProgress} />
        <StatCard to="/my-interviews" icon={CalendarClock} tint="bg-sage-light text-sage" label="Upcoming interviews" value={view.upcoming.length} />
        <StatCard to="/saved" icon={Bookmark} tint="bg-ink-900/[0.06] text-ink-900" label="Saved jobs" value={data.savedIds.length} />
        <StatCard to="/browse" icon={Briefcase} tint="bg-ink-900/[0.06] text-ink-900" label="Open positions" value={data.jobs.length} />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          {/* UPCOMING INTERVIEWS */}
          <Panel
            title="Upcoming interviews"
            action={
              <Link to="/my-interviews" className="text-xs font-semibold text-signal-dark hover:underline">
                View all
              </Link>
            }
          >
            {view.upcoming.length === 0 ? (
              <p className="text-sm text-ink-900/50">No interviews scheduled yet. We&rsquo;ll notify you as soon as one is set.</p>
            ) : (
              <ul className="space-y-3">
                {view.upcoming.slice(0, 3).map((a) => {
                  const d = new Date(a.interview_datetime);
                  return (
                    <li key={a.id} className="flex items-center gap-4 rounded-xl bg-ink-900/[0.03] p-3">
                      <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-signal text-ink-950" style={{ color: '#0a0a0a' }}>
                        <span className="text-[10px] font-bold uppercase leading-none">{d.toLocaleDateString(undefined, { month: 'short' })}</span>
                        <span className="font-display text-xl font-bold leading-tight">{d.getDate()}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-display text-sm font-semibold text-ink-950">{a.job_title}</p>
                        <p className="text-xs text-ink-900/55">
                          {d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })} &middot; {untilLabel(a.interview_datetime)}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>

          {/* RECOMMENDED */}
          <Panel
            title="Recommended for you"
            action={
              <Link to="/browse" className="text-xs font-semibold text-signal-dark hover:underline">
                Browse all
              </Link>
            }
          >
            {!view.hasProfileText && (
              <p className="mb-3 rounded-lg bg-signal/10 px-3 py-2 text-xs text-signal-dark">
                Add your skills and experience in <Link to="/profile" className="font-semibold underline">My Profile</Link> to see how well you match each job.
              </p>
            )}
            {view.recommended.length === 0 ? (
              <p className="text-sm text-ink-900/50">You&rsquo;ve applied to every open position. Check back soon for new ones.</p>
            ) : (
              <ul className="space-y-3">
                {view.recommended.map(({ job, match }) => (
                  <li key={job.id}>
                    <Link
                      to={`/browse?job=${job.id}`}
                      className="flex items-center gap-4 rounded-xl border border-ink-900/[0.08] p-3 transition hover:border-signal/50"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-display text-sm font-semibold text-ink-950">{job.title}</p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2">
                          {labelOf(EMPLOYMENT_TYPES, job.employment_type) && <span className={CHIP}>{labelOf(EMPLOYMENT_TYPES, job.employment_type)}</span>}
                          {labelOf(WORK_SETUPS, job.work_setup) && <span className={CHIP}>{labelOf(WORK_SETUPS, job.work_setup)}</span>}
                          {job.location && (
                            <span className="inline-flex items-center gap-1 text-xs text-ink-900/55">
                              <MapPin size={12} />
                              {job.location}
                            </span>
                          )}
                          {formatSalary(job) && <span className="text-xs text-ink-900/55">{formatSalary(job)}</span>}
                        </div>
                      </div>
                      {match && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-sage-light px-2.5 py-1 text-xs font-bold text-sage">
                          <Sparkles size={12} />
                          {match.percent}% match
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <div className="space-y-5">
          {/* PROFILE STRENGTH */}
          <Panel title="Profile strength">
            <div className="mb-1 flex items-end justify-between">
              <p className="font-display text-3xl font-bold text-ink-950">{view.strength.percent}%</p>
              <p className="text-xs text-ink-900/45">{missing.length === 0 ? 'Complete' : `${missing.length} to go`}</p>
            </div>
            <div className="mb-4 h-2 overflow-hidden rounded-full bg-ink-900/10">
              <div className="h-full rounded-full bg-signal transition-[width] duration-500" style={{ width: `${view.strength.percent}%` }} />
            </div>
            <ul className="space-y-2">
              {view.strength.items.map((i) => (
                <li key={i.key} className={`flex items-center gap-2 text-sm ${i.done ? 'text-ink-900/45' : 'text-ink-900'}`}>
                  {i.done ? <CheckCircle2 size={15} className="text-sage" /> : <Circle size={15} className="text-ink-900/30" />}
                  <span className={i.done ? 'line-through' : ''}>{i.label}</span>
                </li>
              ))}
            </ul>
            {missing.length > 0 && (
              <Link to="/profile" className="btn-signal mt-4 w-full text-sm">
                Complete my profile
              </Link>
            )}
          </Panel>

          {/* RECENT UPDATES */}
          <Panel title="Recent updates">
            {view.recent.length === 0 ? (
              <p className="text-sm text-ink-900/50">Nothing yet. Apply to a position to get started.</p>
            ) : (
              <ul className="space-y-3">
                {view.recent.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink-950">{a.job_title}</p>
                      <p className="text-xs text-ink-900/45">{timeAgo(a.updated_at)}</p>
                    </div>
                    <Badge value={a.status} />
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}