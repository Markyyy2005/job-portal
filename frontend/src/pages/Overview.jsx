import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import {
  BriefcaseBusiness,
  Users,
  UserCheck,
  CalendarDays,
  ArrowUpRight,
  ChevronRight,
  Trophy,
} from 'lucide-react';

import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function Overview() {
  const { user, token } = useAuth();

  const [summary, setSummary] = useState(null);
  const [pipeline, setPipeline] = useState([]);
  const [interviews, setInterviews] = useState([]);

  useEffect(() => {
    async function load() {
      if (
        user.role === 'hr_manager' ||
        user.role === 'hiring_manager'
      ) {
        const dashboard = await api.dashboardSummary(token);
        setSummary(dashboard);

        const data = await api.pipeline(token);
        setPipeline(data.applications.slice(0, 5));
      }

      if (user.role === 'interviewer') {
        const data = await api.interviews(token);
        setInterviews(data.interviews.slice(0, 5));
      }
    }

    load();
  }, [token, user.role]);

  const firstName = user.full_name?.split(' ')[0];

  return (
    <div className="animate-fade-up">

      {/* HEADER */}
      <header className="page-header">

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">

          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-signal-dark">
              Dashboard
            </p>

            <h1 className="page-title">
              Good morning, {firstName}
            </h1>

            <p className="page-subtitle">
              Here's what's happening across your recruitment workspace.
            </p>
          </div>

          {(user.role === 'hr_manager' ||
            user.role === 'hiring_manager') && (
            <Link
              to="/jobs"
              className="btn-signal"
            >
              <BriefcaseBusiness size={17} />
              Manage jobs
            </Link>
          )}

        </div>

      </header>

      {/* HR DASHBOARD */}
      {(user.role === 'hr_manager' ||
        user.role === 'hiring_manager') &&
        summary && (
          <>

            {/* KPI CARDS */}
            <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

              <StatCard
                to="/jobs?status=open"
                icon={BriefcaseBusiness}
                iconTint="text-signal-dark bg-signal/15"
                label="Open positions"
                value={summary.totals.open_jobs}
                description="Currently accepting applications"
              />

              <StatCard
                to="/pipeline"
                icon={Users}
                iconTint="text-ink-900 bg-ink-900/[0.06]"
                label="Applications"
                value={summary.totals.total_applications}
                description="Candidates in your pipeline"
              />

              <StatCard
                to="/pipeline?status=hired"
                icon={UserCheck}
                iconTint="text-sage bg-sage-light"
                label="Hired"
                value={summary.totals.total_hired}
                description="Successful placements"
                accent
              />

              <StatCard
                to="/jobs"
                icon={CalendarDays}
                iconTint="text-ink-900 bg-ink-900/[0.06]"
                label="Total postings"
                value={summary.totals.total_jobs}
                description="All job postings"
              />

            </div>

            {/* MAIN GRID */}
            <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">

              {/* PIPELINE */}
              <section className="card overflow-hidden">

                <div className="flex items-center justify-between border-b border-ink-900/[0.07] px-6 py-5">

                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-signal/15 text-signal-dark">
                      <Trophy size={16} />
                    </div>
                    <div>
                      <h2 className="font-display text-base font-bold">
                        Top candidates
                      </h2>

                      <p className="text-xs text-ink-900/40">
                        Highest screening scores
                      </p>
                    </div>
                  </div>

                  <Link
                    to="/pipeline"
                    className="flex items-center gap-1 text-xs font-bold text-ink-900 transition hover:text-signal-dark"
                  >
                    View pipeline
                    <ArrowUpRight size={14} />
                  </Link>

                </div>

                {pipeline.length === 0 ? (
                  <div className="px-6 py-12 text-center">
                    <Users className="mx-auto mb-3 text-ink-900/15" size={36} />

                    <p className="text-sm font-semibold text-ink-900/50">
                      No applications yet
                    </p>

                    <p className="mt-1 text-xs text-ink-900/30">
                      Candidates will appear here once applications arrive.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-ink-900/[0.06]">

                    {pipeline.map((candidate, index) => (
                      <CandidateRow
                        key={candidate.id}
                        candidate={candidate}
                        index={index}
                      />
                    ))}

                  </div>
                )}

              </section>

              {/* QUICK ACTIONS */}
              <section className="card p-6">

                <h2 className="font-display text-base font-bold">
                  Quick actions
                </h2>

                <p className="mt-1 text-xs text-ink-900/40">
                  Common recruitment tasks
                </p>

                <div className="mt-5 space-y-2">

                  <QuickAction
                    to="/jobs"
                    icon={BriefcaseBusiness}
                    title="Manage job postings"
                    description="Create and manage vacancies"
                  />

                  <QuickAction
                    to="/pipeline"
                    icon={Users}
                    title="Review applicants"
                    description="Screen and shortlist candidates"
                  />

                  {user.role === 'hiring_manager' && (
                    <QuickAction
                      to="/analytics"
                      icon={CalendarDays}
                      title="View analytics"
                      description="Review recruitment metrics"
                    />
                  )}

                </div>

              </section>

            </div>

          </>
        )}

      {/* INTERVIEWER */}
      {user.role === 'interviewer' && (
        <section className="card overflow-hidden">

          <div className="flex items-center gap-3 border-b border-ink-900/[0.07] px-6 py-5">

            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-signal/15 text-signal-dark">
              <CalendarDays size={16} />
            </div>

            <div>
              <h2 className="font-display text-base font-bold">
                Upcoming interviews
              </h2>

              <p className="text-xs text-ink-900/40">
                Your scheduled candidate interviews
              </p>
            </div>

          </div>

          {interviews.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <CalendarDays className="mx-auto mb-3 text-ink-900/15" size={36} />

              <p className="text-sm font-semibold text-ink-900/50">
                No interviews scheduled
              </p>
            </div>
          ) : (
            <div className="divide-y divide-ink-900/[0.06]">

              {interviews.map((iv) => (
                <div
                  key={iv.id}
                  className="flex items-center gap-4 px-6 py-4"
                >

                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-signal/10 text-signal-dark">
                    <CalendarDays size={18} />
                  </div>

                  <div className="min-w-0 flex-1">

                    <p className="text-sm font-semibold text-ink-950">
                      {iv.applicant_name}
                    </p>

                    <p className="mt-0.5 text-xs text-ink-900/45">
                      {iv.job_title}
                    </p>

                  </div>

                  <div className="text-right">
                    <p className="text-xs font-bold text-ink-900">
                      {new Date(iv.interview_datetime).toLocaleDateString()}
                    </p>

                    <p className="mt-0.5 text-xs text-ink-900/40">
                      {new Date(iv.interview_datetime).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>

                </div>
              ))}

            </div>
          )}

        </section>
      )}

    </div>
  );
}

function StatCard({
  to,
  icon: Icon,
  iconTint,
  label,
  value,
  description,
  accent,
}) {
  return (
    <Link
      to={to}
      className="card card-hover block p-5"
    >

      <div className="mb-5 flex items-start justify-between">

        <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${iconTint}`}>
          <Icon size={20} />
        </div>

        {accent && (
          <span className="rounded-full bg-sage-light px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-sage">
            Success
          </span>
        )}

      </div>

      <p className="text-xs font-bold uppercase tracking-wider text-ink-900/40">
        {label}
      </p>

      <p className={`mt-1 font-display text-3xl font-bold ${
        accent ? 'text-sage' : 'text-ink-950'
      }`}>
        {value}
      </p>

      <p className="mt-2 flex items-center gap-1 text-xs text-ink-900/35">
        {description}
        <ChevronRight size={13} className="text-ink-900/25" />
      </p>

    </Link>
  );
}

function CandidateRow({ candidate, index }) {
  const initials = candidate.applicant_name
    ?.split(' ')
    .map((x) => x[0])
    .join('')
    .slice(0, 2);

  const isTop = index === 0;

  return (
    <Link
      to={`/pipeline?job=${candidate.job_posting_id}&app=${candidate.id}`}
      className="group flex items-center gap-4 px-6 py-4 transition hover:bg-paper"
    >

      <span className="w-5 font-mono text-[10px] text-ink-900/25">
        {String(index + 1).padStart(2, '0')}
      </span>

      <div
        className={`flex h-10 w-10 items-center justify-center rounded-full text-xs font-bold text-white ${
          isTop ? 'bg-signal-dark' : 'bg-ink-900'
        }`}
      >
        {initials}
      </div>

      <div className="min-w-0 flex-1">

        <p className="truncate text-sm font-semibold text-ink-950">
          {candidate.applicant_name}
        </p>

        <p className="truncate text-xs text-ink-900/40">
          {candidate.job_title}
        </p>

      </div>

      <div className="text-right">

        <p className={`font-mono text-sm font-bold ${isTop ? 'text-signal-dark' : 'text-ink-900/70'}`}>
          {candidate.score !== null
            ? `${candidate.score}%`
            : '—'}
        </p>

        <p className="text-[10px] uppercase tracking-wide text-ink-900/30">
          Score
        </p>

      </div>

      <ChevronRight
        size={16}
        className="text-ink-900/20 transition group-hover:translate-x-0.5 group-hover:text-ink-900/50"
      />

    </Link>
  );
}

function QuickAction({
  to,
  icon: Icon,
  title,
  description,
}) {
  return (
    <Link
      to={to}
      className="group flex items-center gap-3 rounded-xl border border-ink-900/[0.07] p-3 transition hover:border-signal/40 hover:bg-signal/[0.04]"
    >

      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-signal/10 text-signal-dark">
        <Icon size={17} />
      </div>

      <div className="flex-1">
        <p className="text-sm font-semibold text-ink-950">
          {title}
        </p>

        <p className="text-xs text-ink-900/40">
          {description}
        </p>
      </div>

      <ChevronRight
        size={15}
        className="text-ink-900/20 group-hover:translate-x-0.5 group-hover:text-signal-dark"
      />

    </Link>
  );
}