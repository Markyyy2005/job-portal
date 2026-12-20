import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Banknote,
  Bookmark,
  Briefcase,
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Link2,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

const EMPLOYMENT_TYPES = [
  { value: 'full_time', label: 'Full-time' },
  { value: 'part_time', label: 'Part-time' },
  { value: 'contract', label: 'Contract' },
  { value: 'internship', label: 'Internship' },
];
const WORK_SETUPS = [
  { value: 'on_site', label: 'On-site' },
  { value: 'remote', label: 'Remote' },
  { value: 'hybrid', label: 'Hybrid' },
];
const SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'salary', label: 'Highest salary' },
  { value: 'closing', label: 'Closing soon' },
];

const labelOf = (list, value) => list.find((o) => o.value === value)?.label;
const CHIP =
  'inline-flex items-center gap-1 rounded-full bg-ink-900/[0.06] px-2.5 py-1 text-[11px] font-semibold text-ink-900/60';

/* ---------- helpers ---------- */

function closingLabel(job) {
  if (!job.application_deadline) return null;
  const days = Math.floor((new Date(`${job.application_deadline}T23:59:59`) - new Date()) / 86400000);
  if (days < 0 || days > 7) return null;
  if (days === 0) return 'Closes today';
  if (days === 1) return 'Closes tomorrow';
  return `Closes in ${days} days`;
}

function formatSalary(job) {
  const fmt = (n) => `\u20B1${Number(n).toLocaleString()}`;
  if (job.salary_min != null && job.salary_max != null) return `${fmt(job.salary_min)} - ${fmt(job.salary_max)}`;
  if (job.salary_min != null) return `From ${fmt(job.salary_min)}`;
  if (job.salary_max != null) return `Up to ${fmt(job.salary_max)}`;
  return null;
}

function formatDeadline(d) {
  if (!d) return null;
  return new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

function daysSince(value) {
  if (!value) return null;
  return Math.floor((Date.now() - new Date(value).getTime()) / 86400000);
}

function postedLabel(job) {
  const d = daysSince(job.created_at);
  if (d === null) return null;
  if (d <= 0) return 'Posted today';
  if (d === 1) return 'Posted yesterday';
  if (d < 7) return `Posted ${d} days ago`;
  if (d < 30) return `Posted ${Math.floor(d / 7)} week${Math.floor(d / 7) === 1 ? '' : 's'} ago`;
  return `Posted ${new Date(job.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
}

const isNew = (job) => {
  const d = daysSince(job.created_at);
  return d !== null && d <= 3;
};

const salaryRank = (job) => job.salary_max ?? job.salary_min ?? -1;

/* ---------- little pieces ---------- */

const LOGO_COLORS = [
  ['#ff9a45', '#ff5e00'],
  ['#ffb347', '#f59e0b'],
  ['#34d399', '#059669'],
  ['#60a5fa', '#2563eb'],
  ['#c084fc', '#7c3aed'],
  ['#f472b6', '#db2777'],
];

function JobLogo({ job, size = 46 }) {
  const seed = [...`${job.title}${job.id}`].reduce((a, c) => a + c.charCodeAt(0), 0);
  const [from, to] = LOGO_COLORS[seed % LOGO_COLORS.length];
  const initials = job.title
    .replace(/\(.*?\)/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-xl font-display font-bold text-white shadow-lg"
      style={{ width: size, height: size, background: `linear-gradient(135deg, ${from}, ${to})`, fontSize: size * 0.36 }}
    >
      {initials}
    </span>
  );
}

function JobCard({ job, selected, applied, saved, onSelect, onToggleSave }) {
  const salary = formatSalary(job);
  const closing = closingLabel(job);
  const fresh = isNew(job);

  return (
    <div
      id={`job-${job.id}`}
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect();
        }
      }}
      className={`group relative cursor-pointer rounded-2xl border p-4 outline-none transition-all ${
        selected
          ? 'border-signal/60 bg-signal/[0.08] shadow-[0_0_0_1px_rgba(255,122,26,0.25),0_14px_40px_-20px_rgba(255,122,26,0.5)]'
          : 'border-ink-900/[0.09] bg-ink-900/[0.02] hover:-translate-y-0.5 hover:border-signal/35 hover:bg-ink-900/[0.04] focus-visible:border-signal/50'
      }`}
    >
      {selected && <span className="absolute inset-y-4 left-0 w-1 rounded-r-full bg-signal" />}

      <div className="flex items-start gap-3.5">
        <JobLogo job={job} />

        <div className="min-w-0 flex-1">
          <h3 className="truncate font-display text-[15px] font-semibold text-ink-950">{job.title}</h3>
          <p className="mt-0.5 truncate text-xs text-ink-900/55">
            {[job.department, job.location].filter(Boolean).join(' · ') || 'JobPortal'}
          </p>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleSave();
          }}
          aria-pressed={saved}
          aria-label={saved ? 'Remove from saved jobs' : 'Save job'}
          title={saved ? 'Remove from saved jobs' : 'Save for later'}
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition ${
            saved ? 'text-signal' : 'text-ink-900/30 hover:text-ink-950'
          }`}
        >
          <Bookmark size={18} fill={saved ? 'currentColor' : 'none'} />
        </button>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {labelOf(EMPLOYMENT_TYPES, job.employment_type) && (
          <span className={CHIP}>{labelOf(EMPLOYMENT_TYPES, job.employment_type)}</span>
        )}
        {labelOf(WORK_SETUPS, job.work_setup) && <span className={CHIP}>{labelOf(WORK_SETUPS, job.work_setup)}</span>}
        {salary && (
          <span className={`${CHIP} !bg-sage-light !text-sage`}>
            <Banknote size={11} />
            {salary}
          </span>
        )}
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 text-[11px]">
        <span className="text-ink-900/40">{postedLabel(job)}</span>
        <span className="flex items-center gap-1.5">
          {applied && (
            <span className="inline-flex items-center gap-1 rounded-full bg-sage-light px-2 py-0.5 font-bold text-sage">
              <Check size={10} /> Applied
            </span>
          )}
          {!applied && closing && (
            <span className="inline-flex items-center gap-1 rounded-full bg-rust-light px-2 py-0.5 font-bold text-rust">
              <Clock size={10} /> {closing}
            </span>
          )}
          {!applied && !closing && fresh && (
            <span className="rounded-full bg-signal/15 px-2 py-0.5 font-bold text-signal">New</span>
          )}
        </span>
      </div>
    </div>
  );
}

function Fact({ icon: Icon, label, value }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-ink-900/[0.07] bg-ink-900/[0.02] p-3">
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-signal/10 text-signal">
        <Icon size={15} />
      </span>
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-wider text-ink-900/40">{label}</p>
        <p className="mt-0.5 text-sm font-semibold text-ink-950">{value}</p>
      </div>
    </div>
  );
}

function JobDetail({
  job,
  applied,
  saved,
  resumes,
  onToggleSave,
  applyOpen,
  setApplyOpen,
  selectedResume,
  setSelectedResume,
  onApply,
  onClose,
}) {
  const [copied, setCopied] = useState(false);
  const salary = formatSalary(job);
  const closing = closingLabel(job);
  const criteria = (job.screening_criteria || []).filter((c) => c.keyword);
  const reqLines = (job.requirements || '').split(/\n+/).map((l) => l.trim()).filter(Boolean);

  function copyLink() {
    const url = `${window.location.origin}/browse?job=${job.id}`;
    navigator.clipboard?.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  }

  const facts = [
    salary && { icon: Banknote, label: 'Salary', value: salary },
    labelOf(EMPLOYMENT_TYPES, job.employment_type) && {
      icon: Briefcase,
      label: 'Job type',
      value: labelOf(EMPLOYMENT_TYPES, job.employment_type),
    },
    labelOf(WORK_SETUPS, job.work_setup) && {
      icon: Building2,
      label: 'Work setup',
      value: labelOf(WORK_SETUPS, job.work_setup),
    },
    job.location && { icon: MapPin, label: 'Location', value: job.location },
    { icon: Users, label: 'Vacancies', value: `${job.vacancies} ${job.vacancies === 1 ? 'opening' : 'openings'}` },
    job.application_deadline && {
      icon: CalendarClock,
      label: 'Apply before',
      value: formatDeadline(job.application_deadline),
    },
  ].filter(Boolean);

  return (
    <div>
      {/* back button (phones only) */}
      <button
        type="button"
        onClick={onClose}
        className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-ink-900/70 lg:hidden"
      >
        <ArrowLeft size={16} /> Back to jobs
      </button>

      <div className="overflow-hidden rounded-2xl border border-ink-900/[0.09] bg-ink-900/[0.02]">
        {/* header */}
        <div
          className="relative border-b border-ink-900/[0.08] p-6"
          style={{ background: 'linear-gradient(135deg, rgba(255,122,26,0.14) 0%, rgba(255,122,26,0) 60%)' }}
        >
          <div className="flex items-start gap-4">
            <JobLogo job={job} size={60} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                {isNew(job) && (
                  <span className="rounded-full bg-signal/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-signal">
                    New
                  </span>
                )}
                {closing && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rust-light px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-rust">
                    <Clock size={10} /> {closing}
                  </span>
                )}
              </div>
              <h2 className="mt-1.5 font-display text-2xl font-bold leading-tight text-ink-950">{job.title}</h2>
              <p className="mt-1 text-sm text-ink-900/60">
                {[job.department, job.location].filter(Boolean).join(' · ') || 'JobPortal'}
                {postedLabel(job) && <span className="text-ink-900/35"> · {postedLabel(job)}</span>}
              </p>
            </div>
          </div>

          {/* actions */}
          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            {applied ? (
              <span className="inline-flex items-center gap-2 rounded-xl bg-sage-light px-4 py-2.5 text-sm font-bold text-sage">
                <CheckCircle2 size={16} /> You’ve applied
              </span>
            ) : (
              !applyOpen && (
                <button type="button" className="btn-signal" onClick={() => setApplyOpen(true)}>
                  Apply now
                </button>
              )
            )}

            <button
              type="button"
              onClick={onToggleSave}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                saved
                  ? 'border-signal bg-signal/15 text-signal'
                  : 'border-ink-900/15 text-ink-900/70 hover:border-signal/50 hover:text-ink-950'
              }`}
            >
              <Bookmark size={15} fill={saved ? 'currentColor' : 'none'} />
              {saved ? 'Saved' : 'Save'}
            </button>

            <button
              type="button"
              onClick={copyLink}
              className="inline-flex items-center gap-2 rounded-xl border border-ink-900/15 px-4 py-2.5 text-sm font-semibold text-ink-900/70 transition hover:border-signal/50 hover:text-ink-950"
            >
              {copied ? <Check size={15} /> : <Link2 size={15} />}
              {copied ? 'Link copied' : 'Copy link'}
            </button>
          </div>

          {/* apply panel */}
          {!applied && applyOpen && (
            <div className="mt-4 rounded-xl border border-signal/30 bg-paper/70 p-4">
              {resumes.length === 0 ? (
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm text-rust">
                    Upload a resume in{' '}
                    <Link to="/profile" className="font-semibold underline">
                      My Profile
                    </Link>{' '}
                    first, then come back to apply.
                  </p>
                  <button type="button" onClick={() => setApplyOpen(false)} aria-label="Close" className="text-ink-900/40">
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <>
                  <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-ink-900/50">
                    Choose the resume to send
                  </label>
                  <select className="input text-sm" value={selectedResume} onChange={(e) => setSelectedResume(e.target.value)}>
                    <option value="">Choose a resume…</option>
                    {resumes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.file_format.toUpperCase()} · uploaded {new Date(r.uploaded_at).toLocaleDateString()}
                      </option>
                    ))}
                  </select>
                  <div className="mt-3 flex gap-2">
                    <button type="button" className="btn-signal flex-1" onClick={() => onApply(job.id)}>
                      Confirm application
                    </button>
                    <button type="button" className="btn-ghost" onClick={() => setApplyOpen(false)}>
                      Cancel
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        <div className="space-y-7 p-6">
          {/* quick facts */}
          <div className="grid gap-2.5 sm:grid-cols-2">
            {facts.map((f) => (
              <Fact key={f.label} {...f} />
            ))}
          </div>

          {/* about */}
          {job.description && (
            <section>
              <h3 className="mb-2 font-display text-base font-bold text-ink-950">About the role</h3>
              <p className="whitespace-pre-line text-sm leading-7 text-ink-900/70">{job.description}</p>
            </section>
          )}

          {/* requirements */}
          {reqLines.length > 0 && (
            <section>
              <h3 className="mb-2 font-display text-base font-bold text-ink-950">Requirements</h3>
              {reqLines.length > 1 ? (
                <ul className="space-y-2">
                  {reqLines.map((line, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-sm leading-6 text-ink-900/70">
                      <CheckCircle2 size={15} className="mt-1 shrink-0 text-signal" />
                      {line}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm leading-7 text-ink-900/70">{reqLines[0]}</p>
              )}
            </section>
          )}

          {/* screening keywords */}
          {criteria.length > 0 && (
            <section>
              <h3 className="mb-1 flex items-center gap-2 font-display text-base font-bold text-ink-950">
                <Sparkles size={15} className="text-signal" /> Skills we look for
              </h3>
              <p className="mb-3 text-xs text-ink-900/45">
                Your resume is automatically matched against these keywords.
              </p>
              <div className="flex flex-wrap gap-2">
                {criteria.map((c) => (
                  <span
                    key={c.keyword}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                      c.required
                        ? 'border-signal/40 bg-signal/10 text-signal'
                        : 'border-ink-900/10 bg-ink-900/[0.04] text-ink-900/70'
                    }`}
                    title={c.required ? 'Required' : undefined}
                  >
                    {c.required && <ShieldCheck size={12} />}
                    {c.keyword}
                  </span>
                ))}
              </div>
              {criteria.some((c) => c.required) && (
                <p className="mt-2.5 flex items-center gap-1.5 text-[11px] text-ink-900/40">
                  <ShieldCheck size={12} className="text-signal" /> Highlighted skills are required.
                </p>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

function FilterChip({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
        active
          ? 'border-signal bg-signal text-ink-950 shadow-[0_0_18px_rgba(255,122,26,0.35)]'
          : 'border-ink-900/15 text-ink-900/65 hover:border-signal/50 hover:text-ink-950'
      }`}
    >
      {children}
    </button>
  );
}

function ListSkeleton() {
  return (
    <div className="space-y-3">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="animate-pulse rounded-2xl border border-ink-900/[0.09] p-4">
          <div className="flex gap-3.5">
            <div className="h-[46px] w-[46px] rounded-xl bg-ink-900/10" />
            <div className="flex-1 space-y-2">
              <div className="h-3.5 w-2/3 rounded bg-ink-900/10" />
              <div className="h-3 w-1/2 rounded bg-ink-900/[0.07]" />
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            <div className="h-5 w-16 rounded-full bg-ink-900/[0.07]" />
            <div className="h-5 w-14 rounded-full bg-ink-900/[0.07]" />
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------- page ---------- */

export default function JobsBrowse() {
  const { token } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const focusId = Number(searchParams.get('job')) || null;

  const [savedIds, setSavedIds] = useState(new Set());
  const [savedOnly, setSavedOnly] = useState(false);
  const [jobs, setJobs] = useState([]);
  const [resumes, setResumes] = useState([]);
  const [myApps, setMyApps] = useState([]);
  const [loading, setLoading] = useState(true);

  const [applyOpen, setApplyOpen] = useState(false);
  const [selectedResume, setSelectedResume] = useState('');
  const [message, setMessage] = useState('');
  const [notice, setNotice] = useState('');
  const [sheetOpen, setSheetOpen] = useState(false); // job detail on phones

  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [setupFilter, setSetupFilter] = useState('');
  const [sortBy, setSortBy] = useState('newest');

  async function refresh() {
    const [{ jobs }, { resumes }, { applications }, saved] = await Promise.all([
      api.listJobs(token),
      api.myResumes(token),
      api.myApplications(token),
      api.savedJobs(token).catch(() => ({ job_ids: [] })),
    ]);
    setSavedIds(new Set(saved.job_ids || []));
    setJobs(jobs);
    setResumes(resumes);
    setMyApps(applications);
    setLoading(false);
  }

  useEffect(() => {
    refresh();
  }, []);

  const appliedJobIds = useMemo(() => new Set(myApps.map((a) => a.job_posting_id)), [myApps]);
  const openJobs = useMemo(() => jobs.filter((j) => j.status === 'open'), [jobs]);
  const newThisWeek = openJobs.filter((j) => {
    const d = daysSince(j.created_at);
    return d !== null && d <= 7;
  }).length;

  // most common screening keywords -> quick search suggestions
  const popularKeywords = useMemo(() => {
    const counts = new Map();
    openJobs.forEach((j) =>
      (j.screening_criteria || []).forEach((c) => {
        const k = String(c.keyword || '').trim();
        if (k) counts.set(k, (counts.get(k) || 0) + 1);
      })
    );
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k]) => k);
  }, [openJobs]);

  const visibleJobs = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const list = openJobs.filter((job) => {
      if (typeFilter && job.employment_type !== typeFilter) return false;
      if (setupFilter && job.work_setup !== setupFilter) return false;
      if (savedOnly && !savedIds.has(job.id)) return false;
      if (!term) return true;
      const haystack = [
        job.title,
        job.description,
        job.requirements,
        job.location || '',
        job.department || '',
        ...(job.screening_criteria || []).map((c) => c.keyword),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(term);
    });

    const sorted = [...list];
    if (sortBy === 'salary') sorted.sort((a, b) => salaryRank(b) - salaryRank(a));
    else if (sortBy === 'closing')
      sorted.sort((a, b) => (a.application_deadline || '9999-12-31').localeCompare(b.application_deadline || '9999-12-31'));
    else sorted.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
    return sorted;
  }, [openJobs, searchTerm, typeFilter, setupFilter, savedOnly, savedIds, sortBy]);

  const selectedJob = visibleJobs.find((j) => j.id === focusId) || visibleJobs[0] || null;
  const filtersActive = Boolean(searchTerm || typeFilter || setupFilter || savedOnly);

  function selectJob(id) {
    setSearchParams({ job: String(id) }, { replace: true });
    setSheetOpen(true);
  }

  function clearFilters() {
    setSearchTerm('');
    setTypeFilter('');
    setSetupFilter('');
    setSavedOnly(false);
  }

  // a different job was picked: close the apply panel and old messages
  useEffect(() => {
    setApplyOpen(false);
    setMessage('');
  }, [selectedJob?.id]);

  // first load with ?job=ID (dashboard / saved jobs): bring that card into view
  useEffect(() => {
    if (loading || !focusId) return;
    const el = document.getElementById(`job-${focusId}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [loading]); // eslint-disable-line react-hooks/exhaustive-deps

  async function toggleSave(jobId) {
    const wasSaved = savedIds.has(jobId);
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (wasSaved) next.delete(jobId);
      else next.add(jobId);
      return next;
    });
    try {
      if (wasSaved) await api.unsaveJob(token, jobId);
      else await api.saveJob(token, jobId);
    } catch (err) {
      setSavedIds((prev) => {
        const next = new Set(prev);
        if (wasSaved) next.add(jobId);
        else next.delete(jobId);
        return next;
      });
      setMessage(err.message);
    }
  }

  async function handleApply(jobId) {
    if (!selectedResume) {
      setMessage('Select a resume first.');
      return;
    }
    setMessage('');
    try {
      await api.apply(token, { job_posting_id: jobId, resume_id: Number(selectedResume) });
      setApplyOpen(false);
      await refresh();
      setNotice('Application submitted! We’ll screen your resume and keep you updated.');
      setTimeout(() => setNotice(''), 6000);
    } catch (err) {
      setMessage(err.message);
    }
  }

  return (
    <div className="animate-fade-up">
      {/* HERO */}
      <header
        className="relative mb-6 overflow-hidden rounded-3xl border border-ink-900/[0.09] p-6 sm:p-8"
        style={{
          background:
            'radial-gradient(520px 260px at 0% 0%, rgba(255,122,26,0.22), transparent 65%), radial-gradient(420px 240px at 100% 100%, rgba(255,94,0,0.14), transparent 65%)',
        }}
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-signal">
              <Briefcase size={14} /> Browse jobs
            </p>
            <h1 className="font-display text-3xl font-bold tracking-tight text-ink-950 sm:text-4xl">
              Find your next <span className="text-signal">opportunity</span>
            </h1>
            <p className="mt-2 max-w-xl text-sm text-ink-900/55">
              Search open positions, save the ones you like, and apply in a few clicks. Your resume is screened
              automatically against each posting’s criteria.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-sage-light px-3.5 py-1.5 text-xs font-bold text-sage">
              <CheckCircle2 size={13} /> {openJobs.length} open now
            </span>
            {newThisWeek > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-signal/15 px-3.5 py-1.5 text-xs font-bold text-signal">
                <Sparkles size={13} /> {newThisWeek} new this week
              </span>
            )}
          </div>
        </div>

        {/* search */}
        <div className="relative mt-6">
          <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-900/35" />
          <input
            className="input !py-3.5 text-sm"
            style={{ paddingLeft: '2.9rem', paddingRight: searchTerm ? '2.9rem' : undefined }}
            placeholder="Search job title, skill, department, or keyword…"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-ink-900/40 hover:bg-ink-900/10 hover:text-ink-950"
            >
              <X size={15} />
            </button>
          )}
        </div>

        {popularKeywords.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-ink-900/35">Popular</span>
            {popularKeywords.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setSearchTerm(k)}
                className="rounded-full border border-ink-900/10 bg-ink-900/[0.04] px-3 py-1 text-xs font-medium text-ink-900/65 transition hover:border-signal/50 hover:text-ink-950"
              >
                {k}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* FILTER CHIPS */}
      <div className="mb-5 space-y-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <span className="mr-1 text-[11px] font-bold uppercase tracking-wider text-ink-900/35">Type</span>
          <FilterChip active={!typeFilter} onClick={() => setTypeFilter('')}>All</FilterChip>
          {EMPLOYMENT_TYPES.map((o) => (
            <FilterChip key={o.value} active={typeFilter === o.value} onClick={() => setTypeFilter(typeFilter === o.value ? '' : o.value)}>
              {o.label}
            </FilterChip>
          ))}
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <span className="mr-1 text-[11px] font-bold uppercase tracking-wider text-ink-900/35">Setup</span>
          <FilterChip active={!setupFilter} onClick={() => setSetupFilter('')}>Any</FilterChip>
          {WORK_SETUPS.map((o) => (
            <FilterChip key={o.value} active={setupFilter === o.value} onClick={() => setSetupFilter(setupFilter === o.value ? '' : o.value)}>
              {o.label}
            </FilterChip>
          ))}
        </div>
      </div>

      {notice && (
        <p className="mb-4 flex items-center gap-2 rounded-xl bg-sage-light px-4 py-3 text-sm font-semibold text-sage">
          <CheckCircle2 size={16} /> {notice}
        </p>
      )}

      {loading ? (
        <div className="grid gap-5 lg:grid-cols-[minmax(320px,400px)_minmax(0,1fr)]">
          <ListSkeleton />
          <div className="hidden h-96 animate-pulse rounded-2xl bg-ink-900/[0.04] lg:block" />
        </div>
      ) : openJobs.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-ink-900/15 px-6 py-16 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-ink-900/5 text-ink-900/30">
            <Briefcase size={22} />
          </div>
          <p className="text-sm font-semibold text-ink-900/60">No open positions right now</p>
          <p className="mt-1 text-xs text-ink-900/35">Check back soon for new opportunities.</p>
        </div>
      ) : (
        <>
          {/* results bar */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-ink-900/60">
              <span className="font-bold text-ink-950">{visibleJobs.length}</span>{' '}
              {visibleJobs.length === 1 ? 'job' : 'jobs'} found
              {filtersActive && (
                <button type="button" onClick={clearFilters} className="ml-3 text-xs font-semibold text-signal hover:underline">
                  Clear filters
                </button>
              )}
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-pressed={savedOnly}
                onClick={() => setSavedOnly((v) => !v)}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                  savedOnly
                    ? 'border-signal bg-signal/15 text-signal'
                    : 'border-ink-900/15 text-ink-900/70 hover:border-signal/50'
                }`}
              >
                <Bookmark size={14} fill={savedOnly ? 'currentColor' : 'none'} />
                Saved ({savedIds.size})
              </button>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Sort jobs"
                className="rounded-xl border border-ink-900/15 bg-transparent px-3 py-2 text-xs font-semibold text-ink-900/70 outline-none transition hover:border-signal/50 focus:border-signal"
              >
                {SORTS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {visibleJobs.length === 0 ? (
            <div className="flex flex-col items-center rounded-2xl border border-dashed border-ink-900/15 px-6 py-16 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-ink-900/5 text-ink-900/30">
                <Search size={22} />
              </div>
              <p className="text-sm font-semibold text-ink-900/60">No matching positions</p>
              <p className="mt-1 text-xs text-ink-900/35">Try a different keyword or clear the filters.</p>
              <button type="button" onClick={clearFilters} className="btn-ghost mt-4">
                Clear filters
              </button>
            </div>
          ) : (
            <div className="grid items-start gap-5 lg:grid-cols-[minmax(320px,400px)_minmax(0,1fr)]">
              {/* LIST */}
              <div className="space-y-3">
                {visibleJobs.map((job) => (
                  <JobCard
                    key={job.id}
                    job={job}
                    selected={selectedJob?.id === job.id}
                    applied={appliedJobIds.has(job.id)}
                    saved={savedIds.has(job.id)}
                    onSelect={() => selectJob(job.id)}
                    onToggleSave={() => toggleSave(job.id)}
                  />
                ))}
              </div>

              {/* DETAIL (side panel on desktop, full screen sheet on phones) */}
              <aside
                className={`${
                  sheetOpen ? 'fixed inset-0 z-[70] overflow-y-auto bg-[#0d0d0d] p-4' : 'hidden'
                } lg:sticky lg:top-24 lg:z-auto lg:block lg:max-h-[calc(100vh-7.5rem)] lg:overflow-y-auto lg:bg-transparent lg:p-0`}
              >
                {selectedJob && (
                  <JobDetail
                    key={selectedJob.id}
                    job={selectedJob}
                    applied={appliedJobIds.has(selectedJob.id)}
                    saved={savedIds.has(selectedJob.id)}
                    resumes={resumes}
                    onToggleSave={() => toggleSave(selectedJob.id)}
                    applyOpen={applyOpen}
                    setApplyOpen={setApplyOpen}
                    selectedResume={selectedResume}
                    setSelectedResume={setSelectedResume}
                    onApply={handleApply}
                    onClose={() => setSheetOpen(false)}
                  />
                )}
                {message && <p className="mt-4 rounded-xl bg-rust-light px-4 py-3 text-sm text-rust">{message}</p>}
              </aside>
            </div>
          )}
        </>
      )}
    </div>
  );
}