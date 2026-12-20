import { useEffect, useMemo, useState } from 'react';
import { ratingOf } from '../lib/rating';
import {
  ClipboardList,
  Layers,
  Trophy,
  XCircle,
  CalendarClock,
  Sparkles,
  Undo2,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import PipelineStepper from '../components/PipelineStepper';

const STATUS_META = {
  applied: { bar: 'bg-ink-900/25' },
  screened: { bar: 'bg-signal' },
  shortlisted: { bar: 'bg-sage/60' },
  interviewed: { bar: 'bg-sage/60' },
  hired: { bar: 'bg-sage' },
  rejected: { bar: 'bg-rust' },
};

const FILTERS = {
  all: () => true,
  inProgress: (a) => !['hired', 'rejected'].includes(a.status),
  hired: (a) => a.status === 'hired',
  rejected: (a) => a.status === 'rejected',
};

function MiniStat({ icon: Icon, iconTint, ringTint, label, value, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`card w-full p-4 text-left transition hover:shadow-md ${active ? `ring-2 ${ringTint}` : ''}`}
    >
      <div className={`mb-3 flex h-9 w-9 items-center justify-center rounded-lg ${iconTint}`}>
        <Icon size={16} />
      </div>
      <p className="font-display text-2xl font-bold text-ink-950">{value}</p>
      <p className="text-xs font-semibold uppercase tracking-wide text-ink-900/40">{label}</p>
    </button>
  );
}

export default function MyApplications() {
  const { token } = useAuth();
  const [apps, setApps] = useState(null);
  const [filter, setFilter] = useState('all');
  const [confirmId, setConfirmId] = useState(null);
  const [withdrawing, setWithdrawing] = useState(false);
  const [notice, setNotice] = useState({ tone: '', text: '' });

  useEffect(() => {
    api.myApplications(token).then(({ applications }) => setApps(applications));
  }, []);

  const counts = useMemo(() => {
    if (!apps) return { total: 0, inProgress: 0, hired: 0, rejected: 0 };
    return {
      total: apps.length,
      inProgress: apps.filter(FILTERS.inProgress).length,
      hired: apps.filter(FILTERS.hired).length,
      rejected: apps.filter(FILTERS.rejected).length,
    };
  }, [apps]);

  const visibleApps = useMemo(() => {
    if (!apps) return [];
    return apps.filter(FILTERS[filter]);
  }, [apps, filter]);

  async function withdraw(app) {
    setWithdrawing(true);
    setNotice({ tone: '', text: '' });
    try {
      await api.withdrawApplication(token, app.id);
      setApps((list) => list.filter((x) => x.id !== app.id));
      setConfirmId(null);
      setNotice({ tone: 'ok', text: `Your application for ${app.job_title} was withdrawn.` });
    } catch (err) {
      setNotice({ tone: 'error', text: err.message });
    } finally {
      setWithdrawing(false);
    }
  }

  function toggleFilter(key) {
    setFilter((current) => (current === key ? 'all' : key));
  }

  if (apps === null) return <p className="text-sm text-ink-900/50">Loading your applications&hellip;</p>;

  return (
    <div className="animate-fade-up">

      {/* HEADER */}
      <header className="mb-6 flex items-start gap-3.5">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-ink-900 text-signal">
          <ClipboardList size={20} />
        </div>
        <div>
          <h1 className="page-title">My applications</h1>
          <p className="page-subtitle">Track where each application stands in the JobPortal pipeline.</p>
        </div>
      </header>

      {notice.text && (
        <p
          role={notice.tone === 'error' ? 'alert' : 'status'}
          className={`mb-4 rounded-lg px-3 py-2 text-sm ${notice.tone === 'error' ? 'bg-rust-light text-rust' : 'bg-sage-light text-sage'}`}
        >
          {notice.text}
        </p>
      )}

      {/* KPI ROW — clickable to filter the list below */}
      <div className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <MiniStat
          icon={Layers}
          iconTint="bg-ink-900/[0.06] text-ink-900"
          ringTint="ring-ink-900/30"
          label="Total"
          value={counts.total}
          active={filter === 'all'}
          onClick={() => setFilter('all')}
        />
        <MiniStat
          icon={ClipboardList}
          iconTint="bg-signal/15 text-signal-dark"
          ringTint="ring-signal"
          label="In progress"
          value={counts.inProgress}
          active={filter === 'inProgress'}
          onClick={() => toggleFilter('inProgress')}
        />
        <MiniStat
          icon={Trophy}
          iconTint="bg-sage-light text-sage"
          ringTint="ring-sage"
          label="Hired"
          value={counts.hired}
          active={filter === 'hired'}
          onClick={() => toggleFilter('hired')}
        />
        <MiniStat
          icon={XCircle}
          iconTint="bg-rust-light text-rust"
          ringTint="ring-rust"
          label="Rejected"
          value={counts.rejected}
          active={filter === 'rejected'}
          onClick={() => toggleFilter('rejected')}
        />
      </div>

      {filter !== 'all' && (
        <p className="mb-4 text-xs font-semibold text-ink-900/45">
          Showing {visibleApps.length} of {apps.length} &mdash;{' '}
          <button type="button" onClick={() => setFilter('all')} className="text-signal-dark underline">
            clear filter
          </button>
        </p>
      )}

      {apps.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-ink-900/15 px-6 py-16 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-ink-900/5 text-ink-900/30">
            <ClipboardList size={22} />
          </div>
          <p className="text-sm font-semibold text-ink-900/60">You haven&rsquo;t applied to any postings yet</p>
          <p className="mt-1 text-xs text-ink-900/35">Browse open positions to get started.</p>
        </div>
      ) : visibleApps.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-ink-900/15 px-6 py-16 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-ink-900/5 text-ink-900/30">
            <ClipboardList size={22} />
          </div>
          <p className="text-sm font-semibold text-ink-900/60">No applications match this filter</p>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleApps.map((a) => {
            const meta = STATUS_META[a.status] || STATUS_META.applied;

            return (
              <div key={a.id} className="card flex overflow-hidden">

                {/* status accent bar */}
                <div className={`w-1.5 shrink-0 ${meta.bar}`} />

                <div className="flex-1 p-5">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-base font-semibold text-ink-950">{a.job_title}</h2>
                    {a.score !== null && (
                      <span className="rounded-full bg-ink-900/5 px-3 py-1 font-mono text-xs font-semibold text-ink-900/70">
                        Screening score: {a.score}%
                      </span>
                    )}
                  </div>

                  {a.status === 'rejected' ? (
                    <p className="flex items-center gap-1.5 text-sm font-semibold text-rust">
                      <XCircle size={15} />
                      Not selected for this role
                    </p>
                  ) : (
                    <PipelineStepper status={a.status} />
                  )}

                  {(a.interview_datetime || ratingOf(a) !== null) && (
                    <div className="mt-4 space-y-1.5 border-t border-ink-900/[0.06] pt-4">
                      {a.interview_datetime && (
                        <p className="flex items-center gap-2 text-sm text-ink-900/60">
                          <CalendarClock size={14} className="text-ink-900/35" />
                          Interview scheduled:{' '}
                          <span className="font-semibold text-ink-900">
                            {new Date(a.interview_datetime).toLocaleString()}
                          </span>
                        </p>
                      )}
                      {ratingOf(a) !== null && (
                        <p className="flex items-center gap-2 text-sm text-ink-900/60">
                          <Sparkles size={14} className="text-ink-900/35" />
                          Interview evaluation:{' '}
                          <span className="font-semibold text-ink-900">{ratingOf(a)}%</span>
                        </p>
                      )}
                    </div>
                  )}

                  {['applied', 'screened'].includes(a.status) && (
                    <div className="mt-4 border-t border-ink-900/[0.06] pt-4">
                      {confirmId === a.id ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="mr-1 text-sm text-ink-900/70">Withdraw this application? You can apply again later if the job is still open.</p>
                          <button type="button" className="btn-ghost text-xs" disabled={withdrawing} onClick={() => withdraw(a)}>
                            {withdrawing ? 'Withdrawing…' : 'Yes, withdraw'}
                          </button>
                          <button type="button" className="btn-ghost text-xs" disabled={withdrawing} onClick={() => setConfirmId(null)}>
                            Keep it
                          </button>
                        </div>
                      ) : (
                        <button type="button" className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-900/50 transition hover:text-rust" onClick={() => setConfirmId(a.id)}>
                          <Undo2 size={13} /> Withdraw application
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}