import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Users,
  Download,
  CalendarClock,
  ChevronDown,
  X,
  User,
  Clock,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import PipelineStepper from '../components/PipelineStepper';
import CandidateModal from '../components/CandidateModal';
import { ratingOf } from '../lib/rating';

const STATUSES = ['applied', 'screened', 'shortlisted', 'interviewed', 'hired', 'rejected'];

// Entrance animation for the candidate modal (opens in response to a click)
const MODAL_CSS = `
@keyframes modalPop {
  from { opacity: 0; transform: translateY(14px) scale(0.98); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes backdropIn {
  from { opacity: 0; }
  to { opacity: 1; }
}
.modal-pop { animation: modalPop 0.22s cubic-bezier(0.2, 0.8, 0.2, 1) both; }
.modal-backdrop { animation: backdropIn 0.18s ease-out both; }
`;

// Exact date and time, shown in the viewer's local time zone (e.g. "Oct 23, 2026, 4:15 PM")
function formatDateTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

const STATUS_META = {
  applied: { bar: 'bg-ink-900/25', badge: 'bg-ink-900/[0.06] text-ink-900/60' },
  screened: { bar: 'bg-signal', badge: 'bg-signal/15 text-signal-dark' },
  shortlisted: { bar: 'bg-sage/60', badge: 'bg-sage-light text-sage' },
  interviewed: { bar: 'bg-sage/60', badge: 'bg-sage-light text-sage' },
  hired: { bar: 'bg-sage', badge: 'bg-sage text-white' },
  rejected: { bar: 'bg-rust', badge: 'bg-rust-light text-rust' },
};

export default function Pipeline() {
  const { token, user } = useAuth();
  const { showToast } = useToast();
  const [jobs, setJobs] = useState([]);
  const [apps, setApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [schedulingId, setSchedulingId] = useState(null);
  const [interviewDate, setInterviewDate] = useState('');
  const [downloadingId, setDownloadingId] = useState(null);
  const [downloadError, setDownloadError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const [profileView, setProfileView] = useState(null); // { app, loading, error, profile, resumes }
  const [searchParams, setSearchParams] = useSearchParams();
  const rowRefs = useRef({});

  const jobId = searchParams.get('job') || '';
  const statusFilter = searchParams.get('status') || 'all';
  const highlightId = searchParams.get('app') || '';

  function setJobId(value) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set('job', value); else next.delete('job');
    next.delete('app');
    setSearchParams(next);
  }

  function setStatusFilter(value) {
    const next = new URLSearchParams(searchParams);
    if (value === 'all') next.delete('status'); else next.set('status', value);
    setSearchParams(next);
  }

  useEffect(() => {
    api.listJobs(token).then(({ jobs }) => setJobs(jobs));
  }, []);

  async function refresh() {
    setLoading(true);
    const { applications } = await api.pipeline(token, jobId || undefined);
    setApps(applications);
    setLoading(false);
  }

  useEffect(() => {
    refresh();
  }, [jobId]);

  useEffect(() => {
    if (!highlightId || loading) return;
    setExpandedId(highlightId);
    const el = rowRefs.current[highlightId];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [highlightId, loading, apps]);

  async function changeStatus(id, status) {
    try {
      await api.setStatus(token, id, status);
      showToast(`Status updated to "${status}". Applicant notified by email.`);
      await refresh();
      return true;
    } catch (err) {
      showToast(err.message, { type: 'error' });
      return false;
    }
  }

  async function scheduleInterview(id) {
    if (!interviewDate) return;
    try {
      await api.scheduleInterview(token, id, { interview_datetime: interviewDate });
      showToast('Interview scheduled. Invite emailed to the applicant.');
      setSchedulingId(null);
      setInterviewDate('');
      await refresh();
    } catch (err) {
      showToast(err.message, { type: 'error' });
    }
  }

  async function downloadResume(application) {
    setDownloadError('');
    setDownloadingId(application.id);
    try {
      await api.downloadResume(token, application.resume_id, `${application.applicant_name}-resume`);
    } catch (err) {
      setDownloadError(err.message);
    } finally {
      setDownloadingId(null);
    }
  }

  async function openProfile(application) {
    setProfileView({ app: application, loading: true, error: '', profile: null, resumes: [] });
    try {
      const { profile, resumes } = await api.getApplicant(token, application.applicant_id);
      setProfileView({ app: application, loading: false, error: '', profile, resumes });
    } catch (err) {
      setProfileView({ app: application, loading: false, error: err.message, profile: null, resumes: [] });
    }
  }

  async function exportCsv() {
    setExporting(true);
    setDownloadError('');
    try {
      await api.exportPipeline(token, jobId || undefined);
      showToast('Pipeline exported as CSV.');
    } catch (err) {
      setDownloadError(err.message);
      showToast(err.message, { type: 'error' });
    } finally {
      setExporting(false);
    }
  }

  const visibleApps = statusFilter === 'all' ? apps : apps.filter((a) => a.status === statusFilter);

  const statusCounts = STATUSES.reduce((acc, s) => {
    acc[s] = apps.filter((a) => a.status === s).length;
    return acc;
  }, {});

  return (
    <div className="animate-fade-up">

      {/* HEADER */}
      <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-ink-900 text-signal">
            <Users size={20} />
          </div>
          <div>
            <h1 className="page-title">Applicant pipeline</h1>
            <p className="page-subtitle max-w-xl">
              Candidates are ranked by automated screening score. Move applicants through each stage as decisions are made.
            </p>
          </div>
        </div>

        <button
          className="btn-ghost text-sm"
          onClick={exportCsv}
          disabled={exporting || apps.length === 0}
        >
          <Download size={15} />
          {exporting ? 'Exporting…' : 'Export CSV'}
        </button>
      </header>

      {/* JOB FILTER */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="text-xs font-semibold uppercase tracking-wide text-ink-900/40">Job posting</label>
        <select className="input max-w-xs" value={jobId} onChange={(e) => setJobId(e.target.value)}>
          <option value="">All postings</option>
          {jobs.map((j) => (
            <option key={j.id} value={j.id}>
              {j.title}
            </option>
          ))}
        </select>
      </div>

      {/* STATUS FILTER — segmented control */}
      <div className="mb-6 flex flex-wrap gap-1 rounded-xl border border-ink-900/[0.08] bg-white p-1 shadow-sm">
        <button
          type="button"
          onClick={() => setStatusFilter('all')}
          className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all duration-150 ${
            statusFilter === 'all' ? 'bg-ink-900 text-white shadow-sm' : 'text-ink-900/50 hover:text-ink-900'
          }`}
        >
          All <span className={statusFilter === 'all' ? 'text-white/60' : 'text-ink-900/30'}>{apps.length}</span>
        </button>
        {STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStatusFilter(s)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold capitalize transition-all duration-150 ${
              statusFilter === s ? 'bg-ink-900 text-white shadow-sm' : 'text-ink-900/50 hover:text-ink-900'
            }`}
          >
            {s} <span className={statusFilter === s ? 'text-white/60' : 'text-ink-900/30'}>{statusCounts[s]}</span>
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-sm text-ink-900/50">Loading pipeline&hellip;</p>
      ) : visibleApps.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-ink-900/15 px-6 py-16 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-ink-900/5 text-ink-900/30">
            <Users size={22} />
          </div>
          <p className="text-sm font-semibold text-ink-900/60">No applications for this selection</p>
          <p className="mt-1 text-xs text-ink-900/35">Try a different job posting or status filter.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleApps.map((a, idx) => {
            const meta = STATUS_META[a.status] || STATUS_META.applied;
            const initials = a.applicant_name?.split(' ').map((x) => x[0]).join('').slice(0, 2);

            return (
              <div
                key={a.id}
                ref={(el) => { rowRefs.current[a.id] = el; }}
                className={`card flex overflow-hidden transition ${
                  String(a.id) === String(highlightId) ? 'ring-2 ring-signal' : ''
                }`}
              >
                {/* status accent bar */}
                <div className={`w-1.5 shrink-0 ${meta.bar}`} />

                <div className="flex-1 p-5">
                  <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-xs text-ink-900/30">#{idx + 1}</span>
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink-900 text-xs font-bold text-white">
                        {initials}
                      </div>
                      <div>
                        <h2 className="font-display text-base font-semibold text-ink-950">{a.applicant_name}</h2>
                        <p className="text-xs text-ink-900/45">
                          {a.applicant_email} &middot; applied to <span className="font-medium text-ink-900/60">{a.job_title}</span>
                        </p>
                        <p className="mt-0.5 flex items-center gap-1 text-xs text-ink-900/45">
                          <Clock size={11} />
                          Applied on {formatDateTime(a.created_at)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {a.score !== null ? (
                        <button
                          type="button"
                          onClick={() => setExpandedId(expandedId === a.id ? null : a.id)}
                          className={`rounded-full px-3 py-1 font-mono text-xs font-semibold transition ${
                            a.score_breakdown?.autoRejected
                              ? 'bg-rust-light text-rust'
                              : 'bg-signal/15 text-signal-dark hover:bg-signal/25'
                          }`}
                        >
                          {a.score_breakdown?.autoRejected ? 'Missing must-have' : `${a.score}% match`}
                        </button>
                      ) : (
                        <span className="rounded-full bg-rust-light px-3 py-1 text-xs font-semibold text-rust">Needs manual review</span>
                      )}
                      <span className={`badge capitalize ${meta.badge}`}>{a.status}</span>
                    </div>
                  </div>

                  {expandedId === a.id && a.score_breakdown && (
                    <div className="mb-3 rounded-lg bg-ink-900/[0.04] p-3 text-xs">
                      {a.score_breakdown.matched?.length > 0 && (
                        <p className="mb-1">
                          <span className="font-semibold text-signal-dark">Matched: </span>
                          {a.score_breakdown.matched.map((c) => c.keyword).join(', ')}
                        </p>
                      )}
                      {a.score_breakdown.missing?.length > 0 && (
                        <p>
                          <span className="font-semibold text-rust">Missing: </span>
                          {a.score_breakdown.missing.map((c) => (c.required ? `${c.keyword}★` : c.keyword)).join(', ')}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="mb-4">
                    <PipelineStepper status={a.status} compact />
                  </div>

                  <div className="flex flex-wrap items-center gap-2 border-t border-ink-900/[0.06] pt-4">
                    <div className="relative">
                      <select
                        className="input w-auto appearance-none py-2 pl-3 pr-8 text-xs"
                        value={a.status}
                        onChange={(e) => changeStatus(a.id, e.target.value)}
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>
                            Move to: {s}
                          </option>
                        ))}
                      </select>
                      <ChevronDown size={13} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-900/40" />
                    </div>

                    <button
                      className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-signal-dark transition hover:bg-signal/10"
                      onClick={() => openProfile(a)}
                    >
                      <User size={13} />
                      View profile
                    </button>

                    {schedulingId === a.id ? (
                      <>
                        <input
                          type="datetime-local"
                          className="input w-auto text-xs"
                          value={interviewDate}
                          onChange={(e) => setInterviewDate(e.target.value)}
                        />
                        <button className="btn-signal px-3 py-1.5 text-xs" onClick={() => scheduleInterview(a.id)}>
                          Confirm
                        </button>
                        <button
                          className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-ink-900/50 transition hover:bg-ink-900/5"
                          onClick={() => setSchedulingId(null)}
                        >
                          <X size={13} />
                          Cancel
                        </button>
                        <button
                          className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-ink-900/60 transition hover:bg-ink-900/5"
                          onClick={() => downloadResume(a)}
                          disabled={downloadingId === a.id}
                        >
                          <Download size={13} />
                          {downloadingId === a.id ? 'Downloading…' : 'Download resume'}
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-ink-900/60 transition hover:bg-ink-900/5"
                          onClick={() => setSchedulingId(a.id)}
                        >
                          <CalendarClock size={13} />
                          {a.interview_datetime ? 'Reschedule interview' : 'Schedule interview'}
                        </button>
                        <button
                          className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-ink-900/60 transition hover:bg-ink-900/5"
                          onClick={() => downloadResume(a)}
                          disabled={downloadingId === a.id}
                        >
                          <Download size={13} />
                          {downloadingId === a.id ? 'Downloading…' : 'Download resume'}
                        </button>
                      </>
                    )}

                    {a.interview_datetime && (
                      <span className="ml-auto text-xs text-ink-900/45">
                        Interview: {new Date(a.interview_datetime).toLocaleString()}
                      </span>
                    )}
                    {ratingOf(a) !== null && (
                      <span className="text-xs text-ink-900/45">Interview rating: {ratingOf(a)}%</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* APPLICANT PROFILE MODAL */}
      {profileView && (
        <>
          <style>{MODAL_CSS}</style>
          <CandidateModal
            view={profileView}
            role={user?.role}
            formatDateTime={formatDateTime}
            onClose={() => setProfileView(null)}
            onSetStatus={async (status) => {
              const ok = await changeStatus(profileView.app.id, status);
              if (ok) setProfileView(null);
              return ok;
            }}
            onDownload={(r) =>
              api
                .downloadResume(token, r.id, `${profileView.app.applicant_name}-resume`)
                .catch((err) => showToast(err.message, { type: 'error' }))
            }
          />
        </>
      )}

      {downloadError && (
        <p className="mt-4 rounded-lg bg-rust-light px-3 py-2 text-sm text-rust">{downloadError}</p>
      )}
    </div>
  );
}