import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Banknote, Bookmark, Briefcase, Building2, CalendarClock, CheckCircle2, Clock, MapPin } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { CHIP, EMPLOYMENT_TYPES, WORK_SETUPS, closingLabel, formatDeadline, formatSalary, labelOf } from '../lib/jobs';

export default function SavedJobs() {
  const { token } = useAuth();
  const [jobs, setJobs] = useState(null);
  const [appliedIds, setAppliedIds] = useState(new Set());
  const [unavailable, setUnavailable] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [{ jobs: all }, { job_ids }, { applications }] = await Promise.all([
          api.listJobs(token),
          api.savedJobs(token),
          api.myApplications(token),
        ]);
        if (cancelled) return;
        const byId = new Map(all.filter((j) => j.status === 'open').map((j) => [j.id, j]));
        const open = job_ids.map((id) => byId.get(id)).filter(Boolean);
        setJobs(open);
        setUnavailable(job_ids.length - open.length);
        setAppliedIds(new Set(applications.map((a) => a.job_posting_id)));
      } catch (err) {
        if (!cancelled) {
          setError(err.message);
          setJobs([]);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function remove(jobId) {
    const previous = jobs;
    setJobs((list) => list.filter((j) => j.id !== jobId));
    try {
      await api.unsaveJob(token, jobId);
    } catch (err) {
      setJobs(previous);
      setError(err.message);
    }
  }

  if (jobs === null) return <p className="text-sm text-ink-900/50">Loading your saved jobs&hellip;</p>;

  return (
    <div className="animate-fade-up">
      <header className="mb-6 flex items-start gap-3.5">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-ink-900 text-signal">
          <Bookmark size={20} />
        </div>
        <div>
          <h1 className="page-title">Saved jobs</h1>
          <p className="page-subtitle">Keep track of positions you want to come back to.</p>
        </div>
      </header>

      {error && <p className="mb-4 rounded-lg bg-rust-light px-3 py-2 text-sm text-rust">{error}</p>}

      {unavailable > 0 && (
        <p className="mb-4 rounded-lg bg-signal/10 px-3 py-2 text-xs text-signal-dark">
          {unavailable} saved {unavailable === 1 ? 'job is' : 'jobs are'} no longer open and {unavailable === 1 ? 'is' : 'are'} hidden.
        </p>
      )}

      {jobs.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-ink-900/15 px-6 py-16 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-ink-900/5 text-ink-900/30">
            <Bookmark size={22} />
          </div>
          <p className="text-sm font-semibold text-ink-900/60">You haven&rsquo;t saved any jobs yet</p>
          <p className="mt-1 text-xs text-ink-900/35">Tap the bookmark on a job to save it for later.</p>
          <Link to="/browse" className="btn-primary mt-5 text-sm">
            <Briefcase size={15} /> Browse jobs
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {jobs.map((job) => {
            const applied = appliedIds.has(job.id);
            return (
              <div key={job.id} className="card flex overflow-hidden">
                <div className={`w-1.5 shrink-0 ${applied ? 'bg-sage' : 'bg-signal'}`} />
                <div className="flex flex-1 flex-col p-5">
                  <div className="mb-2 flex items-start justify-between gap-3">
                    <h2 className="font-display text-lg font-semibold text-ink-950">{job.title}</h2>
                    <div className="flex shrink-0 items-center gap-2">
                      {closingLabel(job) && (
                        <span className="badge bg-rust-light text-rust">
                          <Clock size={11} className="mr-1 inline" />
                          {closingLabel(job)}
                        </span>
                      )}
                      {applied && <span className="badge bg-sage-light text-sage">Applied</span>}
                    </div>
                  </div>

                  <div className="mb-3 flex flex-wrap gap-2">
                    {labelOf(EMPLOYMENT_TYPES, job.employment_type) && <span className={CHIP}>{labelOf(EMPLOYMENT_TYPES, job.employment_type)}</span>}
                    {labelOf(WORK_SETUPS, job.work_setup) && <span className={CHIP}>{labelOf(WORK_SETUPS, job.work_setup)}</span>}
                    {job.department && (
                      <span className={CHIP}>
                        <Building2 size={11} />
                        {job.department}
                      </span>
                    )}
                  </div>

                  <div className="mb-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-ink-900/60">
                    {job.location && (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin size={13} />
                        {job.location}
                      </span>
                    )}
                    {formatSalary(job) && (
                      <span className="inline-flex items-center gap-1.5">
                        <Banknote size={13} />
                        {formatSalary(job)}
                      </span>
                    )}
                    {job.application_deadline && (
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarClock size={13} />
                        Apply by {formatDeadline(job.application_deadline)}
                      </span>
                    )}
                  </div>

                  <div className="mt-auto flex flex-wrap gap-2">
                    {applied ? (
                      <p className="flex items-center gap-1.5 text-sm font-semibold text-sage">
                        <CheckCircle2 size={15} />
                        You&rsquo;ve already applied
                      </p>
                    ) : (
                      <Link to={`/browse?job=${job.id}`} className="btn-primary text-xs">
                        View &amp; apply
                      </Link>
                    )}
                    <button type="button" className="btn-ghost text-xs" onClick={() => remove(job.id)}>
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}