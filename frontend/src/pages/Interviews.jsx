import { useEffect, useMemo, useState } from 'react';
import { CalendarClock, CheckCircle2, ClipboardList, Gauge, Pencil, Search, Star, Users } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import Badge from '../components/Badge';
import Avatar from '../components/Avatar';
import { CRITERIA, RECOMMENDATIONS, ratingOf, ratingTier } from '../lib/rating';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Awaiting evaluation' },
  { key: 'done', label: 'Evaluated' },
];

const EMPTY_FORM = { rating: 70, criteria: {}, recommendation: '', notes: '' };

function clamp(n) {
  const v = Math.round(Number(n));
  if (!Number.isFinite(v)) return 1;
  return Math.min(100, Math.max(1, v));
}

function RatingBar({ value, className = '' }) {
  const tier = ratingTier(value);
  return (
    <div className={`h-2 overflow-hidden rounded-full bg-ink-900/10 ${className}`}>
      <div className={`h-full rounded-full transition-[width] duration-500 ${tier.bar}`} style={{ width: `${value}%` }} />
    </div>
  );
}

function Stat({ icon: Icon, label, value }) {
  return (
    <div className="card flex items-center gap-3 p-4">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-signal/15 text-signal-dark">
        <Icon size={18} />
      </span>
      <div className="min-w-0">
        <p className="font-display text-xl font-bold leading-none text-ink-950">{value}</p>
        <p className="mt-1 truncate text-xs text-ink-900/50">{label}</p>
      </div>
    </div>
  );
}

function RatingSlider({ id, value, onChange }) {
  return (
    <div className="flex items-center gap-3">
      <input
        id={id}
        type="range"
        min={1}
        max={100}
        value={value}
        onChange={(e) => onChange(clamp(e.target.value))}
        className="h-2 w-full cursor-pointer accent-[#FF7A1A]"
      />
      <div className="relative w-20 shrink-0">
        <input
          type="number"
          min={1}
          max={100}
          value={value}
          onChange={(e) => onChange(clamp(e.target.value))}
          className="input py-1.5 pr-6 text-right text-sm"
          aria-label="Rating percent"
        />
        <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-ink-900/40">%</span>
      </div>
    </div>
  );
}

function EvaluationForm({ initial, busy, error, onSubmit, onCancel, submitLabel }) {
  const [form, setForm] = useState(initial || EMPTY_FORM);
  const tier = ratingTier(form.rating);

  function setCriterion(key, val) {
    const criteria = { ...form.criteria, [key]: val };
    const vals = Object.values(criteria);
    const avg = Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
    setForm({ ...form, criteria, rating: avg });
  }

  return (
    <div className="space-y-5 rounded-xl border border-ink-900/10 bg-paper p-4 sm:p-5">
      {/* Overall */}
      <div>
        <div className="mb-2 flex items-end justify-between gap-3">
          <label className="label mb-0" htmlFor="overall-rating">Overall rating</label>
          <p className={`font-display text-sm font-bold ${tier.text}`}>{tier.label}</p>
        </div>
        <RatingSlider id="overall-rating" value={form.rating} onChange={(rating) => setForm({ ...form, rating })} />
        <p className="mt-1.5 text-xs text-ink-900/40">Rate from 1 to 100%. Rating the criteria below fills this in with their average.</p>
      </div>

      {/* Criteria */}
      <div>
        <p className="label">Rate by criteria (optional)</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {CRITERIA.map((c) => (
            <div key={c.key}>
              <p className="mb-1 text-sm font-medium text-ink-900">{c.label}</p>
              {form.criteria[c.key] === undefined ? (
                <button type="button" className="btn-ghost w-full py-1.5 text-xs" onClick={() => setCriterion(c.key, form.rating)}>
                  Add rating
                </button>
              ) : (
                <RatingSlider id={`c-${c.key}`} value={form.criteria[c.key]} onChange={(v) => setCriterion(c.key, v)} />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Recommendation */}
      <div>
        <p className="label">Your recommendation</p>
        <div className="flex flex-wrap gap-2">
          {RECOMMENDATIONS.map((r) => (
            <button
              key={r.key}
              type="button"
              aria-pressed={form.recommendation === r.key}
              onClick={() => setForm({ ...form, recommendation: form.recommendation === r.key ? '' : r.key })}
              className={`rounded-xl border px-3.5 py-2 text-sm font-semibold transition ${
                form.recommendation === r.key ? r.active : 'border-ink-900/15 text-ink-900/70 hover:border-signal/50'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="label" htmlFor="eval-notes">Notes</label>
        <textarea
          id="eval-notes"
          className="input"
          rows={3}
          placeholder="Strengths, concerns, and anything HR should know."
          value={form.notes}
          onChange={(e) => setForm({ ...form, notes: e.target.value })}
        />
      </div>

      {error && <p className="rounded-lg bg-rust/10 px-3 py-2 text-sm text-rust">{error}</p>}

      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-signal text-sm" disabled={busy} onClick={() => onSubmit(form)}>
          {busy ? 'Saving…' : submitLabel}
        </button>
        <button type="button" className="btn-ghost text-sm" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}

function EvaluationResult({ iv, rating, canEdit, onEdit }) {
  const tier = ratingTier(rating);
  const rec = RECOMMENDATIONS.find((r) => r.key === iv.evaluation_recommendation);
  const criteria = iv.evaluation_criteria || {};
  const shown = CRITERIA.filter((c) => criteria[c.key] !== undefined);

  return (
    <div className="rounded-xl border border-ink-900/10 bg-paper p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex items-baseline gap-1">
          <span className={`font-display text-4xl font-bold leading-none ${tier.text}`}>{rating}</span>
          <span className="text-lg font-semibold text-ink-900/40">%</span>
        </div>
        <div className="min-w-[160px] flex-1">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <p className={`font-display text-sm font-bold ${tier.text}`}>{tier.label}</p>
            {rec && <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${rec.chip}`}>{rec.label}</span>}
          </div>
          <RatingBar value={rating} />
        </div>
        {canEdit && (
          <button type="button" className="btn-ghost px-3 py-1.5 text-xs" onClick={onEdit}>
            <Pencil size={13} /> Edit
          </button>
        )}
      </div>

      {shown.length > 0 && (
        <dl className="mt-4 grid gap-x-6 gap-y-3 border-t border-ink-900/[0.07] pt-4 sm:grid-cols-2">
          {shown.map((c) => (
            <div key={c.key}>
              <div className="mb-1 flex justify-between text-xs">
                <dt className="text-ink-900/60">{c.label}</dt>
                <dd className="font-semibold text-ink-900">{criteria[c.key]}%</dd>
              </div>
              <RatingBar value={criteria[c.key]} className="h-1.5" />
            </div>
          ))}
        </dl>
      )}

      {iv.evaluation_notes && (
        <p className="mt-4 whitespace-pre-wrap border-t border-ink-900/[0.07] pt-4 text-sm leading-relaxed text-ink-900/80">
          {iv.evaluation_notes}
        </p>
      )}

      {iv.evaluator_name && (
        <p className="mt-3 text-xs text-ink-900/40">
          Evaluated by {iv.evaluator_name}
          {iv.evaluated_at ? ` on ${new Date(iv.evaluated_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}` : ''}
        </p>
      )}
    </div>
  );
}

export default function Interviews() {
  const { token, user } = useAuth();
  const [interviews, setInterviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');

  const isInterviewer = user.role === 'interviewer';

  async function refresh() {
    setLoading(true);
    setLoadError('');
    try {
      const { interviews } = await api.interviews(token);
      setInterviews(interviews);
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  async function submitEvaluation(id, form) {
    setBusy(true);
    setFormError('');
    try {
      await api.submitEvaluation(token, id, {
        evaluation_rating: form.rating,
        evaluation_criteria: Object.keys(form.criteria).length ? form.criteria : undefined,
        evaluation_recommendation: form.recommendation || undefined,
        evaluation_notes: form.notes,
      });
      setEditingId(null);
      await refresh();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function openEditor(id) {
    setFormError('');
    setEditingId(id);
  }

  const stats = useMemo(() => {
    const rated = interviews.map(ratingOf).filter((r) => r !== null);
    return {
      total: interviews.length,
      pending: interviews.length - rated.length,
      done: rated.length,
      avg: rated.length ? Math.round(rated.reduce((a, b) => a + b, 0) / rated.length) : null,
    };
  }, [interviews]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return interviews.filter((iv) => {
      const done = ratingOf(iv) !== null;
      if (filter === 'pending' && done) return false;
      if (filter === 'done' && !done) return false;
      if (!q) return true;
      return `${iv.applicant_name} ${iv.job_title}`.toLowerCase().includes(q);
    });
  }, [interviews, filter, search]);

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-2xl font-bold">Scheduled interviews</h1>
        <p className="mt-1 text-sm text-ink-900/60">Coordinate interview times and rate each candidate from 1 to 100%.</p>
      </header>

      {!loading && !loadError && interviews.length > 0 && (
        <>
          <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat icon={Users} label="Interviews" value={stats.total} />
            <Stat icon={ClipboardList} label="Awaiting evaluation" value={stats.pending} />
            <Stat icon={CheckCircle2} label="Evaluated" value={stats.done} />
            <Stat icon={Gauge} label="Average rating" value={stats.avg === null ? '—' : `${stats.avg}%`} />
          </div>

          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter interviews">
              {FILTERS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  role="tab"
                  aria-selected={filter === f.key}
                  onClick={() => setFilter(f.key)}
                  className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ${
                    filter === f.key
                      ? 'border-signal bg-signal text-ink-950'
                      : 'border-ink-900/15 text-ink-900/70 hover:border-signal/50'
                  }`}
                  style={filter === f.key ? { color: '#0a0a0a' } : undefined}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="relative sm:w-64">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-900/40" />
              <input
                type="search"
                className="input pl-9"
                placeholder="Search candidate or job"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </>
      )}

      {loading ? (
        <p className="text-sm text-ink-900/50">Loading interviews&hellip;</p>
      ) : loadError ? (
        <p className="rounded-xl bg-rust-light px-4 py-3 text-sm text-rust">Couldn’t load interviews. {loadError}</p>
      ) : interviews.length === 0 ? (
        <p className="text-sm text-ink-900/50">No interviews scheduled yet. Schedule one from the applicant pipeline.</p>
      ) : visible.length === 0 ? (
        <p className="text-sm text-ink-900/50">No interviews match this filter.</p>
      ) : (
        <div className="space-y-4">
          {visible.map((iv) => {
            const rating = ratingOf(iv);
            const editing = editingId === iv.id;
            const initialForm =
              rating !== null
                ? {
                    rating,
                    criteria: iv.evaluation_criteria || {},
                    recommendation: iv.evaluation_recommendation || '',
                    notes: iv.evaluation_notes || '',
                  }
                : EMPTY_FORM;

            return (
              <div key={iv.id} className="card p-5">
                <div className="mb-3 flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar name={iv.applicant_name} src={iv.applicant_avatar_path} size={44} zoomable />
                    <div className="min-w-0">
                      <h2 className="truncate font-display text-base font-semibold">{iv.applicant_name}</h2>
                      <p className="truncate text-xs text-ink-900/50">{iv.job_title}</p>
                    </div>
                  </div>
                  <Badge value={iv.status} />
                </div>

                <p className="mb-4 flex items-center gap-2 text-sm text-ink-900/70">
                  <CalendarClock size={15} className="text-ink-900/40" />
                  Scheduled for <span className="font-semibold">{new Date(iv.interview_datetime).toLocaleString()}</span>
                </p>

                {editing ? (
                  <EvaluationForm
                    initial={initialForm}
                    busy={busy}
                    error={formError}
                    submitLabel={rating !== null ? 'Save changes' : 'Submit evaluation'}
                    onSubmit={(form) => submitEvaluation(iv.id, form)}
                    onCancel={() => setEditingId(null)}
                  />
                ) : rating !== null ? (
                  <EvaluationResult iv={iv} rating={rating} canEdit={isInterviewer} onEdit={() => openEditor(iv.id)} />
                ) : isInterviewer ? (
                  <button type="button" className="btn-ghost text-sm" onClick={() => openEditor(iv.id)}>
                    <Star size={15} /> Rate this interview
                  </button>
                ) : (
                  <p className="text-xs text-ink-900/40">Awaiting interviewer evaluation.</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
