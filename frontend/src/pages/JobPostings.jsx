import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Briefcase,
  Pencil,
  Trash2,
  Play,
  Pause,
  Plus,
  X,
  Star,
  AlertTriangle,
  MapPin,
  Banknote,
  CalendarClock,
  Copy,
  Clock,
  Users,
  Building2,
  ArrowRight,
  ArrowLeft,
  Search,
  Sparkles,
  CheckCircle2,
  FileText,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';

const EMPTY_CRITERION = { keyword: '', weight: 10, required: false };
const STATUS_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'open', label: 'Open' },
  { value: 'draft', label: 'Draft' },
  { value: 'closed', label: 'Closed' },
];

const STATUS_STYLES = {
  open: { bar: 'bg-sage', badge: 'bg-sage-light text-sage', label: 'Open' },
  draft: { bar: 'bg-signal', badge: 'bg-signal/15 text-signal-dark', label: 'Draft' },
  closed: { bar: 'bg-ink-900/25', badge: 'bg-ink-900/5 text-ink-900/50', label: 'Closed' },
};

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
const labelOf = (list, value) => list.find((o) => o.value === value)?.label;
const CHIP = 'inline-flex items-center gap-1 rounded-full bg-ink-900/[0.06] px-2.5 py-1 text-[11px] font-semibold text-ink-900/60';

// "Closes in N days" label for open jobs whose deadline is within a week.
function closingLabel(job) {
  if (job.status !== 'open' || !job.application_deadline) return null;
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

function blankForm() {
  return {
    title: '', description: '', requirements: '', status: 'draft',
    location: '', salary_min: '', salary_max: '', application_deadline: '',
    employment_type: '', work_setup: '', vacancies: 1, department: '',
    screening_criteria: [{ ...EMPTY_CRITERION }],
  };
}

function jobToForm(job) {
  return {
    title: job.title,
    description: job.description,
    requirements: job.requirements,
    status: job.status,
    location: job.location || '',
    salary_min: job.salary_min ?? '',
    salary_max: job.salary_max ?? '',
    application_deadline: job.application_deadline || '',
    employment_type: job.employment_type || '',
    work_setup: job.work_setup || '',
    vacancies: job.vacancies || 1,
    department: job.department || '',
    screening_criteria: job.screening_criteria?.length ? job.screening_criteria : [{ ...EMPTY_CRITERION }],
  };
}

/* ---------- extra helpers + little pieces (new design) ---------- */

const SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'applicants', label: 'Most applicants' },
  { value: 'closing', label: 'Closing soon' },
  { value: 'title', label: 'Title A–Z' },
];

function daysSince(value) {
  if (!value) return null;
  return Math.floor((Date.now() - new Date(value).getTime()) / 86400000);
}

function postedLabel(job) {
  const d = daysSince(job.created_at);
  if (d === null) return null;
  if (d <= 0) return 'Created today';
  if (d === 1) return 'Created yesterday';
  if (d < 7) return `Created ${d} days ago`;
  return `Created ${new Date(job.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
}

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

function StatCard({ icon: Icon, label, value, hint, tone = 'signal', active, onClick }) {
  const tones = {
    signal: 'bg-signal/15 text-signal',
    sage: 'bg-sage-light text-sage',
    muted: 'bg-ink-900/[0.07] text-ink-900/60',
  };
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`rounded-2xl border p-4 text-left transition ${
        active
          ? 'border-signal/60 bg-signal/[0.08]'
          : 'border-ink-900/[0.09] bg-ink-900/[0.02]'
      } ${onClick ? 'hover:-translate-y-0.5 hover:border-signal/40' : ''}`}
    >
      <div className="flex items-center justify-between">
        <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${tones[tone]}`}>
          <Icon size={17} />
        </span>
        <span className="font-display text-2xl font-bold text-ink-950">{value}</span>
      </div>
      <p className="mt-3 text-xs font-bold uppercase tracking-wider text-ink-900/45">{label}</p>
      <p className="mt-0.5 text-[11px] text-ink-900/35">{hint}</p>
    </Tag>
  );
}

function FilterChip({ active, onClick, children, count }) {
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
      {count !== undefined && <span className={active ? 'text-ink-950/60' : 'text-ink-900/35'}> {count}</span>}
    </button>
  );
}

function PostingCard({ job, selected, onSelect }) {
  const style = STATUS_STYLES[job.status] || STATUS_STYLES.closed;
  const closing = closingLabel(job);
  const salary = formatSalary(job);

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
          <div className="flex items-start justify-between gap-2">
            <h3 className="truncate font-display text-[15px] font-semibold text-ink-950">{job.title}</h3>
            <span className={`badge shrink-0 ${style.badge}`}>{style.label}</span>
          </div>
          <p className="mt-0.5 truncate text-xs text-ink-900/55">
            {[job.department, job.location].filter(Boolean).join(' · ') || 'No department / location'}
          </p>
        </div>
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

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-ink-900/[0.06] pt-3 text-[11px]">
        <span className="flex items-center gap-1.5 text-ink-900/55">
          <Users size={12} />
          <span className="font-bold text-ink-950">{job.applicant_count ?? 0}</span> applicants ·{' '}
          <span className="font-bold text-ink-950">{job.shortlisted_count ?? 0}</span> shortlisted
        </span>
        {closing && (
          <span className="inline-flex items-center gap-1 rounded-full bg-rust-light px-2 py-0.5 font-bold text-rust">
            <Clock size={10} /> {closing}
          </span>
        )}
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

function PostingDetail({ job, onClose, onToggleStatus, onEdit, onDuplicate, onDelete }) {
  const style = STATUS_STYLES[job.status] || STATUS_STYLES.closed;
  const closing = closingLabel(job);
  const salary = formatSalary(job);
  const criteria = job.screening_criteria || [];
  const totalWeight = criteria.reduce((sum, c) => sum + c.weight, 0) || 1;
  const applicants = job.applicant_count ?? 0;
  const shortlisted = job.shortlisted_count ?? 0;
  const rate = applicants ? Math.round((shortlisted / applicants) * 100) : 0;
  const reqLines = (job.requirements || '').split(/\n+/).map((l) => l.trim()).filter(Boolean);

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
    job.application_deadline && { icon: CalendarClock, label: 'Deadline', value: formatDeadline(job.application_deadline) },
  ].filter(Boolean);

  const actionBtn =
    'inline-flex items-center gap-2 rounded-xl border border-ink-900/15 px-4 py-2.5 text-sm font-semibold text-ink-900/70 transition hover:border-signal/50 hover:text-ink-950';

  return (
    <div>
      <button
        type="button"
        onClick={onClose}
        className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-ink-900/70 lg:hidden"
      >
        <ArrowLeft size={16} /> Back to postings
      </button>

      <div className="overflow-hidden rounded-2xl border border-ink-900/[0.09] bg-ink-900/[0.02]">
        {/* header */}
        <div
          className="border-b border-ink-900/[0.08] p-6"
          style={{ background: 'linear-gradient(135deg, rgba(255,122,26,0.14) 0%, rgba(255,122,26,0) 60%)' }}
        >
          <div className="flex items-start gap-4">
            <JobLogo job={job} size={60} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`badge ${style.badge}`}>{style.label}</span>
                {closing && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rust-light px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-rust">
                    <Clock size={10} /> {closing}
                  </span>
                )}
              </div>
              <h2 className="mt-1.5 font-display text-2xl font-bold leading-tight text-ink-950">{job.title}</h2>
              <p className="mt-1 text-sm text-ink-900/60">
                {[job.department, job.location].filter(Boolean).join(' · ') || 'No department / location'}
                {postedLabel(job) && <span className="text-ink-900/35"> · {postedLabel(job)}</span>}
              </p>
            </div>
          </div>

          {/* actions */}
          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            {job.status !== 'open' ? (
              <button type="button" className="btn-signal" onClick={() => onToggleStatus(job, 'open')}>
                <Play size={15} />
                {job.status === 'draft' ? 'Publish job' : 'Reopen job'}
              </button>
            ) : (
              <button type="button" className={actionBtn} onClick={() => onToggleStatus(job, 'closed')}>
                <Pause size={15} />
                Close job
              </button>
            )}
            <button type="button" className={actionBtn} onClick={() => onEdit(job)}>
              <Pencil size={15} />
              Edit
            </button>
            <button type="button" className={actionBtn} onClick={() => onDuplicate(job)}>
              <Copy size={15} />
              Duplicate
            </button>
            <button
              type="button"
              className="inline-flex items-center gap-2 rounded-xl border border-rust/30 px-4 py-2.5 text-sm font-semibold text-rust transition hover:bg-rust-light"
              onClick={() => onDelete(job)}
            >
              <Trash2 size={15} />
              Delete
            </button>
          </div>
        </div>

        <div className="space-y-7 p-6">
          {/* applicant funnel */}
          <section className="rounded-2xl border border-ink-900/[0.08] bg-ink-900/[0.03] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex gap-6">
                <div>
                  <p className="font-display text-3xl font-bold text-ink-950">{applicants}</p>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-ink-900/45">Applicants</p>
                </div>
                <div>
                  <p className="font-display text-3xl font-bold text-sage">{shortlisted}</p>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-ink-900/45">Shortlisted</p>
                </div>
                <div>
                  <p className="font-display text-3xl font-bold text-signal">{rate}%</p>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-ink-900/45">Shortlist rate</p>
                </div>
              </div>

              {applicants > 0 ? (
                <Link to={`/pipeline?job=${job.id}`} className="btn-signal">
                  View applicants <ArrowRight size={15} />
                </Link>
              ) : (
                <span className="text-xs text-ink-900/40">No applicants yet</span>
              )}
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-ink-900/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-signal to-[#ffb26b] transition-[width] duration-700"
                style={{ width: `${rate}%` }}
              />
            </div>
          </section>

          {/* quick facts */}
          <div className="grid gap-2.5 sm:grid-cols-2">
            {facts.map((f) => (
              <Fact key={f.label} {...f} />
            ))}
          </div>

          {job.description && (
            <section>
              <h3 className="mb-2 font-display text-base font-bold text-ink-950">About the role</h3>
              <p className="whitespace-pre-line text-sm leading-7 text-ink-900/70">{job.description}</p>
            </section>
          )}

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

          <section>
            <h3 className="mb-1 flex items-center gap-2 font-display text-base font-bold text-ink-950">
              <Sparkles size={15} className="text-signal" /> Screening criteria
            </h3>
            {criteria.length === 0 ? (
              <p className="text-sm text-ink-900/45">
                No screening criteria yet. Click <span className="font-semibold">Edit</span> to add keywords so resumes can be scored automatically.
              </p>
            ) : (
              <>
                <p className="mb-3 text-xs text-ink-900/45">
                  A resume’s score is the % of total weight matched by keyword.
                </p>
                <div className="space-y-2">
                  {criteria.map((c) => (
                    <div key={c.keyword} className="flex items-center gap-3">
                      <span className="flex w-36 shrink-0 items-center gap-1.5 truncate font-mono text-xs text-ink-900/70">
                        {c.required && <Star size={11} className="shrink-0 fill-signal text-signal" />}
                        {c.keyword}
                      </span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-ink-900/[0.08]">
                        <div
                          className={`h-full rounded-full ${c.required ? 'bg-rust/70' : 'bg-signal'}`}
                          style={{ width: `${Math.min(100, (c.weight / totalWeight) * 100 * 2)}%` }}
                        />
                      </div>
                      <span className="w-7 shrink-0 text-right font-mono text-xs text-ink-900/45">{c.weight}</span>
                    </div>
                  ))}
                </div>
                {criteria.some((c) => c.required) && (
                  <p className="mt-3 flex items-center gap-1.5 text-[11px] text-ink-900/40">
                    <Star size={11} className="fill-signal text-signal" /> Must-have: candidates without it are flagged for review.
                  </p>
                )}
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

export default function JobPostings() {
  const { token } = useAuth();
  const { showToast } = useToast();
  const [jobs, setJobs] = useState([]);

  const [showForm, setShowForm] = useState(false);
  const [editingJob, setEditingJob] = useState(null);
  const [form, setForm] = useState(blankForm());
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [searchParams, setSearchParams] = useSearchParams();
  const statusFilter = searchParams.get('status') || 'all';
  const focusId = Number(searchParams.get('job')) || null;

  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [sheetOpen, setSheetOpen] = useState(false); // job detail on phones
  const formRef = useRef(null);

  function setStatusFilter(value) {
    const next = new URLSearchParams(searchParams);
    if (value === 'all') next.delete('status');
    else next.set('status', value);
    setSearchParams(next);
  }

  function selectJob(id) {
    const next = new URLSearchParams(searchParams);
    next.set('job', String(id));
    setSearchParams(next, { replace: true });
    setSheetOpen(true);
  }

  function scrollToForm() {
    setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  }

  async function refresh() {
    const { jobs } = await api.listJobs(token);
    setJobs(jobs);
  }

  useEffect(() => {
    refresh();
  }, []);

  function openCreateForm() {
    setEditingJob(null);
    setForm(blankForm());
    setMessage('');
    setShowForm(true);
    scrollToForm();
  }

  function openEditForm(job) {
    setEditingJob(job);
    setForm(jobToForm(job));
    setMessage('');
    setShowForm(true);
    scrollToForm();
  }

  function closeForm() {
    setShowForm(false);
    setEditingJob(null);
    setMessage('');
  }

  function updateCriterion(i, field, value) {
    setForm((f) => {
      const criteria = [...f.screening_criteria];
      criteria[i] = { ...criteria[i], [field]: field === 'weight' ? Number(value) : field === 'required' ? Boolean(value) : value };
      return { ...f, screening_criteria: criteria };
    });
  }

  function addCriterion() {
    setForm((f) => ({ ...f, screening_criteria: [...f.screening_criteria, { ...EMPTY_CRITERION }] }));
  }

  function removeCriterion(i) {
    setForm((f) => ({ ...f, screening_criteria: f.screening_criteria.filter((_, idx) => idx !== i) }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      const criteria = form.screening_criteria.filter((c) => c.keyword.trim());
      const payload = {
        ...form,
        location: form.location.trim() || null,
        salary_min: form.salary_min === '' ? null : Number(form.salary_min),
        salary_max: form.salary_max === '' ? null : Number(form.salary_max),
        application_deadline: form.application_deadline || null,
        employment_type: form.employment_type || null,
        work_setup: form.work_setup || null,
        vacancies: Number(form.vacancies) || 1,
        department: form.department.trim() || null,
        screening_criteria: criteria,
      };

      if (editingJob) {
        await api.updateJob(token, editingJob.id, payload);
        showToast(`"${form.title}" updated.`);
      } else {
        await api.createJob(token, payload);
        showToast('Job posting created.');
      }

      closeForm();
      await refresh();
    } catch (err) {
      setMessage(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(job, status) {
    await api.updateJob(token, job.id, { status });
    showToast(`"${job.title}" is now ${status}.`);
    await refresh();
  }

  async function duplicateJob(job) {
    try {
      await api.duplicateJob(token, job.id);
      showToast(`"${job.title}" duplicated as a new draft.`);
      await refresh();
    } catch (err) {
      showToast(err.message, { type: 'error' });
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteJob(token, deleteTarget.id);
      showToast(`"${deleteTarget.title}" deleted.`, { type: 'info' });
      setDeleteTarget(null);
      await refresh();
    } catch (err) {
      showToast(err.message, { type: 'error' });
    } finally {
      setDeleting(false);
    }
  }

  const counts = {
    all: jobs.length,
    open: jobs.filter((j) => j.status === 'open').length,
    draft: jobs.filter((j) => j.status === 'draft').length,
    closed: jobs.filter((j) => j.status === 'closed').length,
  };
  const totalApplicants = jobs.reduce((sum, j) => sum + (j.applicant_count || 0), 0);
  const totalShortlisted = jobs.reduce((sum, j) => sum + (j.shortlisted_count || 0), 0);

  const visibleJobs = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const list = jobs.filter((job) => {
      if (statusFilter !== 'all' && job.status !== statusFilter) return false;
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
    if (sortBy === 'applicants') sorted.sort((a, b) => (b.applicant_count || 0) - (a.applicant_count || 0));
    else if (sortBy === 'closing')
      sorted.sort((a, b) => (a.application_deadline || '9999-12-31').localeCompare(b.application_deadline || '9999-12-31'));
    else if (sortBy === 'title') sorted.sort((a, b) => a.title.localeCompare(b.title));
    else sorted.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
    return sorted;
  }, [jobs, statusFilter, searchTerm, sortBy]);

  const selectedJob = visibleJobs.find((j) => j.id === focusId) || visibleJobs[0] || null;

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
              <Briefcase size={14} /> Job postings
            </p>
            <h1 className="font-display text-3xl font-bold tracking-tight text-ink-950 sm:text-4xl">
              Manage your <span className="text-signal">vacancies</span>
            </h1>
            <p className="mt-2 max-w-xl text-sm text-ink-900/55">
              Publish vacancies, define weighted screening criteria, and follow every applicant from one place.
            </p>
          </div>

          <button className="btn-signal text-sm" onClick={() => (showForm ? closeForm() : openCreateForm())}>
            {showForm ? <X size={16} /> : <Plus size={16} />}
            {showForm ? 'Close form' : 'New posting'}
          </button>
        </div>

        {/* search */}
        <div className="relative mt-6">
          <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-900/35" />
          <input
            className="input !py-3.5 text-sm"
            style={{ paddingLeft: '2.9rem', paddingRight: searchTerm ? '2.9rem' : undefined }}
            placeholder="Search your postings by title, department, location, or keyword…"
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
      </header>

      {/* STATS */}
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          icon={CheckCircle2}
          label="Open positions"
          value={counts.open}
          hint="Accepting applications"
          tone="sage"
          active={statusFilter === 'open'}
          onClick={() => setStatusFilter(statusFilter === 'open' ? 'all' : 'open')}
        />
        <StatCard
          icon={FileText}
          label="Drafts"
          value={counts.draft}
          hint="Not published yet"
          active={statusFilter === 'draft'}
          onClick={() => setStatusFilter(statusFilter === 'draft' ? 'all' : 'draft')}
        />
        <StatCard icon={Users} label="Applicants" value={totalApplicants} hint="Across all postings" />
        <StatCard icon={Star} label="Shortlisted" value={totalShortlisted} hint="Ready for interview" tone="sage" />
      </div>

      {/* CREATE / EDIT FORM */}
      {showForm && (
        <form ref={formRef} onSubmit={handleSubmit} className="card mb-7 scroll-mt-24 overflow-hidden">
          <div className="flex items-center gap-2 border-b border-ink-900/[0.07] bg-paper/60 px-6 py-4">
            {editingJob ? <Pencil size={15} className="text-signal-dark" /> : <Plus size={15} className="text-signal-dark" />}
            <h2 className="font-display text-sm font-bold">
              {editingJob ? `Editing "${editingJob.title}"` : 'New job posting'}
            </h2>
          </div>

          <div className="space-y-4 p-6">
            <div>
              <label className="label">Title</label>
              <input className="input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </div>
            <div>
              <label className="label">Description</label>
              <textarea
                className="input"
                rows={2}
                required
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Requirements</label>
              <textarea
                className="input"
                rows={2}
                required
                value={form.requirements}
                onChange={(e) => setForm({ ...form, requirements: e.target.value })}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label">Location</label>
                <input
                  className="input"
                  placeholder="e.g. Cebu City, Philippines"
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                />
              </div>
              <div>
                <label className="label">Application deadline</label>
                <input
                  type="date"
                  className="input"
                  value={form.application_deadline}
                  onChange={(e) => setForm({ ...form, application_deadline: e.target.value })}
                />
              </div>
              <div>
                <label className="label">Minimum salary (PHP)</label>
                <input
                  type="number"
                  min={0}
                  className="input"
                  placeholder="e.g. 20000"
                  value={form.salary_min}
                  onChange={(e) => setForm({ ...form, salary_min: e.target.value })}
                />
              </div>
              <div>
                <label className="label">Maximum salary (PHP)</label>
                <input
                  type="number"
                  min={0}
                  className="input"
                  placeholder="e.g. 35000"
                  value={form.salary_max}
                  onChange={(e) => setForm({ ...form, salary_max: e.target.value })}
                />
              </div>
              <div>
                <label className="label">Employment type</label>
                <select
                  className="input"
                  value={form.employment_type}
                  onChange={(e) => setForm({ ...form, employment_type: e.target.value })}
                >
                  <option value="">Not specified</option>
                  {EMPLOYMENT_TYPES.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Work setup</label>
                <select
                  className="input"
                  value={form.work_setup}
                  onChange={(e) => setForm({ ...form, work_setup: e.target.value })}
                >
                  <option value="">Not specified</option>
                  {WORK_SETUPS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Department / category</label>
                <input
                  className="input"
                  placeholder="e.g. Engineering, Sales, HR"
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                />
              </div>
              <div>
                <label className="label">Number of vacancies</label>
                <input
                  type="number"
                  min={1}
                  max={1000}
                  className="input"
                  value={form.vacancies}
                  onChange={(e) => setForm({ ...form, vacancies: e.target.value })}
                />
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="label mb-0">Screening criteria (keyword + weight)</label>
                <button type="button" onClick={addCriterion} className="text-xs font-semibold text-signal-dark hover:underline">
                  + Add criterion
                </button>
              </div>
              <div className="space-y-2">
                {form.screening_criteria.map((c, i) => (
                  <div key={i} className="flex gap-2">
                    <input
                      className="input"
                      style={{ flex: '1 1 0%', minWidth: 0 }}
                      placeholder="e.g. react"
                      value={c.keyword}
                      onChange={(e) => updateCriterion(i, 'keyword', e.target.value)}
                    />
                    <input
                      type="number"
                      min={1}
                      max={100}
                      className="input"
                      style={{ width: '6rem', flex: 'none' }}
                      value={c.weight}
                      onChange={(e) => updateCriterion(i, 'weight', e.target.value)}
                    />
                    <label className="flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-ink-900/10 px-3 text-xs text-ink-900/60">
                      <input
                        type="checkbox"
                        checked={!!c.required}
                        onChange={(e) => updateCriterion(i, 'required', e.target.checked)}
                      />
                      Must-have
                    </label>
                    <button type="button" onClick={() => removeCriterion(i)} className="btn-ghost px-3 text-xs">
                      &times;
                    </button>
                  </div>
                ))}
              </div>
              <p className="mt-1 text-xs text-ink-900/40">
                Weights are relative — a resume's score is the % of total weight matched by keyword. "Must-have" criteria
                automatically flag a candidate for review if their resume doesn't contain that keyword at all.
              </p>
            </div>

            <div>
              <label className="label">Status</label>
              <select className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="draft">Draft</option>
                <option value="open">Open</option>
                <option value="closed">Closed</option>
              </select>
            </div>

            {message && <p className="rounded-lg bg-rust-light px-3 py-2 text-sm text-rust">{message}</p>}

            <div className="flex gap-2 pt-1">
              <button className="btn-signal text-sm" disabled={saving}>
                {saving ? 'Saving…' : editingJob ? 'Save changes' : 'Create posting'}
              </button>
              <button type="button" className="btn-ghost text-sm" onClick={closeForm} disabled={saving}>
                Cancel
              </button>
            </div>
          </div>
        </form>
      )}

      {/* STATUS CHIPS + SORT */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {STATUS_FILTERS.map((f) => (
            <FilterChip key={f.value} active={statusFilter === f.value} onClick={() => setStatusFilter(f.value)} count={counts[f.value]}>
              {f.label}
            </FilterChip>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <p className="hidden text-sm text-ink-900/55 sm:block">
            <span className="font-bold text-ink-950">{visibleJobs.length}</span> {visibleJobs.length === 1 ? 'posting' : 'postings'}
          </p>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            aria-label="Sort postings"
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

      {/* BOARD */}
      {visibleJobs.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-ink-900/15 px-6 py-16 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-ink-900/5 text-ink-900/30">
            <Briefcase size={22} />
          </div>
          <p className="text-sm font-semibold text-ink-900/60">
            {searchTerm ? 'No matching postings' : `No ${statusFilter === 'all' ? '' : statusFilter} job postings`}
          </p>
          <p className="mt-1 text-xs text-ink-900/35">
            {searchTerm
              ? 'Try a different keyword.'
              : statusFilter === 'all'
                ? 'Create your first posting to get started.'
                : 'Try a different filter, or create a new posting.'}
          </p>
        </div>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(320px,400px)_minmax(0,1fr)]">
          {/* LIST */}
          <div className="space-y-3">
            {visibleJobs.map((job) => (
              <PostingCard key={job.id} job={job} selected={selectedJob?.id === job.id} onSelect={() => selectJob(job.id)} />
            ))}
          </div>

          {/* DETAIL (side panel on desktop, full screen sheet on phones) */}
          <aside
            className={`${
              sheetOpen ? 'fixed inset-0 z-[70] overflow-y-auto bg-[#0d0d0d] p-4' : 'hidden'
            } lg:sticky lg:top-24 lg:z-auto lg:block lg:max-h-[calc(100vh-7.5rem)] lg:overflow-y-auto lg:bg-transparent lg:p-0`}
          >
            {selectedJob && (
              <PostingDetail
                key={selectedJob.id}
                job={selectedJob}
                onClose={() => setSheetOpen(false)}
                onToggleStatus={toggleStatus}
                onEdit={(j) => {
                  setSheetOpen(false);
                  openEditForm(j);
                }}
                onDuplicate={duplicateJob}
                onDelete={setDeleteTarget}
              />
            )}
          </aside>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-soft">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-rust-light text-rust">
              <AlertTriangle size={20} />
            </div>
            <h3 className="font-display text-lg font-bold text-ink-950">
              Delete this posting?
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-900/55">
              <span className="font-semibold text-ink-900">"{deleteTarget.title}"</span> and its screening criteria will
              be permanently removed. This cannot be undone.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                className="btn-ghost text-sm"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="inline-flex items-center gap-2 rounded-xl bg-rust px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-rust/90 active:scale-[0.98] disabled:opacity-60"
                onClick={confirmDelete}
                disabled={deleting}
              >
                {deleting ? 'Deleting…' : 'Delete posting'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}