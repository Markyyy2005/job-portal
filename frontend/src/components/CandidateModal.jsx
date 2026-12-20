import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Mail,
  Phone,
  MapPin,
  Link2,
  Download,
  FileText,
  Briefcase,
  GraduationCap,
  Award,
  Wrench,
  UserRound,
  Clock,
  Check,
  AlertTriangle,
  ChevronDown,
  Star,
  ClipboardCheck,
} from 'lucide-react';
import PipelineStepper from './PipelineStepper';
import Avatar from './Avatar';
import { CRITERIA, RECOMMENDATIONS, ratingOf, ratingTier } from '../lib/rating';

const STATUSES = ['applied', 'screened', 'shortlisted', 'interviewed', 'hired', 'rejected'];

// Dot color for the status pill that sits on the navy header.
const STATUS_DOT = {
  applied: 'bg-white/50',
  screened: 'bg-signal',
  shortlisted: 'bg-[#6FBFAE]',
  interviewed: 'bg-[#6FBFAE]',
  hired: 'bg-[#6FBFAE]',
  rejected: 'bg-[#E9806A]',
};

const FORMAT_LABEL = {
  pdf: 'PDF resume',
  docx: 'Word resume',
  scanned: 'Scanned resume',
};

// "React, Node.js; SQL" or one-per-line -> ['React', 'Node.js', 'SQL']
function splitList(text) {
  if (!text) return [];
  return text
    .split(/[,;\n•|]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function verdict(score, autoRejected) {
  if (autoRejected) return { label: 'Missing a must-have', stroke: 'stroke-rust', text: 'text-rust' };
  if (score >= 70) return { label: 'Strong match', stroke: 'stroke-sage', text: 'text-sage' };
  if (score >= 40) return { label: 'Partial match', stroke: 'stroke-signal', text: 'text-signal-dark' };
  return { label: 'Low match', stroke: 'stroke-rust', text: 'text-rust' };
}

/* ---------- small building blocks ---------- */

function ScoreRing({ value, stroke }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(value));
    return () => cancelAnimationFrame(id);
  }, [value]);

  const r = 34;
  const c = 2 * Math.PI * r;

  return (
    <div className="relative h-[104px] w-[104px] shrink-0">
      <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="40" cy="40" r={r} fill="none" strokeWidth="7" className="stroke-ink-900/[0.08]" />
        <circle
          cx="40"
          cy="40"
          r={r}
          fill="none"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - shown / 100)}
          className={`${stroke} transition-[stroke-dashoffset] duration-1000 ease-out`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-[26px] font-bold leading-none text-ink-950">{value}%</span>
        <span className="mt-1 text-[11px] font-medium text-ink-900/45">match</span>
      </div>
    </div>
  );
}

function Chip({ tone, children }) {
  const styles = {
    good: 'bg-sage-light text-sage',
    bad: 'bg-rust-light text-rust',
    plain: 'bg-ink-900/[0.06] text-ink-900/80',
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${styles[tone]}`}>
      {children}
    </span>
  );
}

function Section({ icon: Icon, title, children }) {
  return (
    <section className="py-5 first:pt-0 last:pb-0">
      <h4 className="mb-2.5 flex items-center gap-2 font-display text-sm font-semibold text-ink-950">
        <Icon size={15} className="text-signal-dark" />
        {title}
      </h4>
      {children}
    </section>
  );
}

function Empty({ children = 'Not provided by the applicant.' }) {
  return <p className="text-sm text-ink-900/40">{children}</p>;
}

function Prose({ text }) {
  if (!text) return <Empty />;
  return <p className="max-w-[68ch] whitespace-pre-wrap text-[15px] leading-relaxed text-ink-900/80">{text}</p>;
}

function ContactRow({ icon: Icon, label, children }) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-ink-900/55 shadow-sm ring-1 ring-ink-900/[0.06]">
        <Icon size={15} />
      </span>
      <div className="min-w-0">
        <p className="text-xs text-ink-900/45">{label}</p>
        <div className="break-words text-sm font-medium text-ink-900">{children}</div>
      </div>
    </div>
  );
}

/* ---------- main component ---------- */

export default function CandidateModal({
  view,
  role,
  formatDateTime,
  onClose,
  onSetStatus, // async (status) => boolean
  onDownload, // (resume) => void
}) {
  const [busy, setBusy] = useState(false);
  const [confirmReject, setConfirmReject] = useState(false);

  const { app, profile, resumes } = view;
  const isHR = role === 'hr_manager';
  const canDecide = role === 'hr_manager' || role === 'hiring_manager';
  const firstName = app.applicant_name?.split(' ')[0] || 'this applicant';

  // Esc closes the dialog
  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Lock page scroll while the dialog is open
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  async function act(status) {
    setBusy(true);
    const ok = await onSetStatus(status);
    setBusy(false);
    if (!ok) setConfirmReject(false);
  }

  const hasScore = app.score !== null && app.score !== undefined;
  const breakdown = app.score_breakdown;
  const v = hasScore ? verdict(app.score, breakdown?.autoRejected) : null;
  const matched = breakdown?.matched || [];
  const missing = breakdown?.missing || [];

  const skills = splitList(profile?.skills);

  const interviewRating = ratingOf(app);
  const interviewTier = interviewRating !== null ? ratingTier(interviewRating) : null;
  const recommendation = RECOMMENDATIONS.find((r) => r.key === app.evaluation_recommendation);
  const criteriaShown = CRITERIA.filter((c) => app.evaluation_criteria?.[c.key] !== undefined);

  /* --- sidebar blocks (order depends on role) --- */
  const contactBlock = profile && (
    <div key="contact">
      <h4 className="mb-3 font-display text-sm font-semibold text-ink-950">Contact</h4>
      <div className="space-y-3.5">
        <ContactRow icon={Phone} label="Phone">
          {profile.phone ? (
            <a href={`tel:${profile.phone.replace(/\s+/g, '')}`} className="hover:text-signal-dark">
              {profile.phone}
            </a>
          ) : (
            <span className="font-normal text-ink-900/40">Not provided</span>
          )}
        </ContactRow>
        <ContactRow icon={Mail} label="Email">
          <a href={`mailto:${app.applicant_email}`} className="hover:text-signal-dark">
            {app.applicant_email}
          </a>
        </ContactRow>
        <ContactRow icon={MapPin} label="Address">
          {profile.address || <span className="font-normal text-ink-900/40">Not provided</span>}
        </ContactRow>
        {profile.linkedin_url && (
          <ContactRow icon={Link2} label="LinkedIn">
            <a
              href={profile.linkedin_url}
              target="_blank"
              rel="noreferrer"
              className="text-signal-dark underline decoration-signal/40 underline-offset-2 hover:decoration-signal"
            >
              View profile
            </a>
          </ContactRow>
        )}
      </div>
    </div>
  );

  const resumeBlock = profile && (
    <div key="resumes">
      <h4 className="mb-3 font-display text-sm font-semibold text-ink-950">
        {resumes.length > 1 ? `Resumes (${resumes.length})` : 'Resume'}
      </h4>
      {resumes.length === 0 ? (
        <Empty>No resume uploaded.</Empty>
      ) : (
        <div className="space-y-3">
          {resumes.map((r) => {
            const submitted = r.id === app.resume_id;
            return (
              <div
                key={r.id}
                className={`rounded-xl bg-white p-3.5 shadow-sm ring-1 ${
                  submitted ? 'ring-signal/40' : 'ring-ink-900/[0.07]'
                }`}
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-ink-900 text-signal">
                    <FileText size={16} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-ink-950">
                      {FORMAT_LABEL[r.file_format] || r.file_format.toUpperCase()}
                    </p>
                    <p className="text-xs text-ink-900/45">
                      Uploaded {new Date(r.uploaded_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                    </p>
                    {submitted && (
                      <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-sage-light px-2 py-0.5 text-[11px] font-bold text-sage">
                        <Check size={11} /> Submitted with application
                      </span>
                    )}
                  </div>
                </div>

                {r.parsed_text ? (
                  <details className="group mt-3">
                    <summary className="flex cursor-pointer list-none items-center gap-1 text-xs font-semibold text-signal-dark">
                      <ChevronDown size={13} className="transition-transform group-open:rotate-180" />
                      Show extracted text
                    </summary>
                    <p className="mt-2 max-h-48 overflow-y-auto whitespace-pre-wrap rounded-lg bg-paper p-2.5 text-xs leading-relaxed text-ink-900/70">
                      {r.parsed_text}
                    </p>
                  </details>
                ) : (
                  <div className="mt-3 flex items-start gap-2 rounded-lg bg-signal/10 p-2.5">
                    <AlertTriangle size={14} className="mt-0.5 shrink-0 text-signal-dark" />
                    <p className="text-xs leading-relaxed text-ink-900/75">
                      No text could be read from this file. Open the original to review it.
                    </p>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => onDownload(r)}
                  className={`mt-3 w-full justify-center py-2 text-xs ${
                    r.parsed_text ? 'btn-ghost' : 'btn-primary'
                  }`}
                >
                  <Download size={14} />
                  Download original
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  // HR starts with how to reach the candidate; hiring managers start with the resume.
  const sidebar = isHR ? [contactBlock, resumeBlock] : [resumeBlock, contactBlock];

  // Rendered into <body> so `fixed` is relative to the viewport,
  // not to a transformed page wrapper (this was the cause of the broken layout).
  return createPortal(
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-end justify-center bg-ink-950/60 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="candidate-title"
        className="modal-pop flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-soft sm:rounded-2xl"
      >
        {/* ===== HEADER ===== */}
        <header className="relative shrink-0 bg-ink-900 px-6 pb-5 pt-6 sm:px-8">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute right-4 top-4 rounded-lg p-1.5 text-white/60 transition hover:bg-white/10 hover:text-white"
          >
            <X size={18} />
          </button>

          <div className="flex items-start gap-4 pr-8">
            <Avatar
              name={app.applicant_name}
              src={profile?.avatar_path || app.applicant_avatar_path}
              size={64}
              rounded="rounded-2xl"
              zoomable
              className="ring-2 ring-white/10"
            />
            <div className="min-w-0">
              <h3 id="candidate-title" className="font-display text-xl font-bold text-white sm:text-2xl">
                {app.applicant_name}
              </h3>
              <p className="mt-0.5 flex items-center gap-1.5 text-sm text-white/70">
                <Briefcase size={13} className="shrink-0" />
                <span>
                  Applied for <span className="font-semibold text-white">{app.job_title}</span>
                </span>
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-white/60">
                <span className="flex items-center gap-1.5">
                  <Clock size={12} />
                  {formatDateTime(app.created_at)}
                </span>
                <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-2.5 py-1 font-semibold capitalize text-white">
                  <span className={`h-2 w-2 rounded-full ${STATUS_DOT[app.status] || 'bg-white/50'}`} />
                  {app.status}
                </span>
              </div>
            </div>
          </div>
        </header>

        {/* ===== STAGE STRIP ===== */}
        <div className="shrink-0 overflow-x-auto border-b border-ink-900/[0.07] bg-white px-6 py-3 sm:px-8">
          <PipelineStepper status={app.status} />
        </div>

        {/* ===== BODY ===== */}
        <div className="min-h-0 flex-1 overflow-y-auto">
          {view.loading && (
            <div className="space-y-3 px-8 py-8" aria-busy="true">
              <div className="h-24 animate-pulse rounded-xl bg-ink-900/[0.05]" />
              <div className="h-4 w-2/3 animate-pulse rounded bg-ink-900/[0.05]" />
              <div className="h-4 w-1/2 animate-pulse rounded bg-ink-900/[0.05]" />
            </div>
          )}

          {view.error && (
            <p className="m-6 rounded-xl bg-rust-light px-4 py-3 text-sm text-rust">
              Couldn’t load this profile. {view.error}
            </p>
          )}

          {profile && (
            <div className="grid md:grid-cols-[minmax(0,1fr)_300px]">
              {/* ---- main column ---- */}
              <div className="px-6 py-6 sm:px-8">
                {/* Screening result */}
                <section className="border-b border-ink-900/[0.07] pb-6">
                  <h4 className="mb-3 font-display text-sm font-semibold text-ink-950">Screening result</h4>

                  {hasScore ? (
                    <div className="flex flex-col gap-5 rounded-2xl bg-paper p-5 sm:flex-row sm:items-center">
                      <div className="flex items-center gap-4">
                        <ScoreRing value={app.score} stroke={v.stroke} />
                        <p className={`font-display text-base font-bold sm:hidden ${v.text}`}>{v.label}</p>
                      </div>
                      <div className="min-w-0 flex-1 space-y-3">
                        <p className={`hidden font-display text-base font-bold sm:block ${v.text}`}>{v.label}</p>

                        {matched.length > 0 && (
                          <div>
                            <p className="mb-1.5 text-xs text-ink-900/50">Found in resume</p>
                            <div className="flex flex-wrap gap-1.5">
                              {matched.map((c) => (
                                <Chip key={c.keyword} tone="good">
                                  <Check size={11} />
                                  {c.keyword}
                                </Chip>
                              ))}
                            </div>
                          </div>
                        )}

                        {missing.length > 0 && (
                          <div>
                            <p className="mb-1.5 text-xs text-ink-900/50">Not found</p>
                            <div className="flex flex-wrap gap-1.5">
                              {missing.map((c) => (
                                <Chip key={c.keyword} tone="bad">
                                  {c.required ? <Star size={11} className="fill-current" /> : <X size={11} />}
                                  {c.keyword}
                                  {c.required && <span className="font-medium opacity-80">must-have</span>}
                                </Chip>
                              ))}
                            </div>
                          </div>
                        )}

                        {matched.length === 0 && missing.length === 0 && (
                          <p className="text-sm text-ink-900/50">No keyword details were recorded for this score.</p>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start gap-4 rounded-2xl bg-signal/10 p-5 ring-1 ring-signal/25">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-signal text-ink-950">
                        <AlertTriangle size={20} />
                      </span>
                      <div>
                        <p className="font-display text-base font-bold text-ink-950">Needs manual review</p>
                        <p className="mt-1 max-w-[60ch] text-sm leading-relaxed text-ink-900/70">
                          The resume couldn’t be read automatically, so there’s no match score. Open the original file
                          and decide from there.
                        </p>
                      </div>
                    </div>
                  )}
                </section>

                {/* Interview evaluation (submitted by the interviewer) */}
                {interviewRating !== null && (
                  <section className="border-b border-ink-900/[0.07] py-6">
                    <h4 className="mb-3 flex items-center gap-2 font-display text-sm font-semibold text-ink-950">
                      <ClipboardCheck size={15} className="text-signal-dark" />
                      Interview evaluation
                    </h4>
                    <div className="rounded-2xl bg-paper p-5">
                      <div className="flex flex-wrap items-center gap-4">
                        <p className={`font-display text-3xl font-bold leading-none ${interviewTier.text}`}>
                          {interviewRating}
                          <span className="text-base font-semibold text-ink-900/40">%</span>
                        </p>
                        <div className="min-w-[140px] flex-1">
                          <div className="mb-1.5 flex items-center justify-between gap-2">
                            <p className={`font-display text-sm font-bold ${interviewTier.text}`}>{interviewTier.label}</p>
                            {recommendation && (
                              <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${recommendation.chip}`}>
                                {recommendation.label}
                              </span>
                            )}
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-ink-900/10">
                            <div className={`h-full rounded-full ${interviewTier.bar}`} style={{ width: `${interviewRating}%` }} />
                          </div>
                        </div>
                      </div>

                      {criteriaShown.length > 0 && (
                        <dl className="mt-4 grid gap-x-6 gap-y-3 border-t border-ink-900/[0.07] pt-4 sm:grid-cols-2">
                          {criteriaShown.map((c) => (
                            <div key={c.key}>
                              <div className="mb-1 flex justify-between text-xs">
                                <dt className="text-ink-900/60">{c.label}</dt>
                                <dd className="font-semibold text-ink-900">{app.evaluation_criteria[c.key]}%</dd>
                              </div>
                              <div className="h-1.5 overflow-hidden rounded-full bg-ink-900/10">
                                <div
                                  className={`h-full rounded-full ${ratingTier(app.evaluation_criteria[c.key]).bar}`}
                                  style={{ width: `${app.evaluation_criteria[c.key]}%` }}
                                />
                              </div>
                            </div>
                          ))}
                        </dl>
                      )}

                      {app.evaluation_notes && (
                        <p className="mt-4 max-w-[68ch] whitespace-pre-wrap border-t border-ink-900/[0.07] pt-4 text-sm leading-relaxed text-ink-900/80">
                          {app.evaluation_notes}
                        </p>
                      )}
                    </div>
                  </section>
                )}

                <div className="divide-y divide-ink-900/[0.07] pt-5">
                  <Section icon={UserRound} title="Summary">
                    <Prose text={profile.summary} />
                  </Section>

                  <Section icon={Wrench} title="Skills">
                    {skills.length === 0 ? (
                      <Empty />
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {skills.map((s) => (
                          <Chip key={s} tone="plain">
                            {s}
                          </Chip>
                        ))}
                      </div>
                    )}
                  </Section>

                  <Section icon={Briefcase} title="Work experience">
                    <Prose text={profile.work_experience} />
                  </Section>

                  <Section icon={GraduationCap} title="Education">
                    <Prose text={profile.education} />
                  </Section>

                  <Section icon={Award} title="Certifications">
                    <Prose text={profile.certifications} />
                  </Section>
                </div>
              </div>

              {/* ---- sidebar ---- */}
              <aside className="space-y-7 border-t border-ink-900/[0.07] bg-paper/70 px-6 py-6 md:border-l md:border-t-0">
                {sidebar}
              </aside>
            </div>
          )}
        </div>

        {/* ===== FOOTER ===== */}
        <footer className="shrink-0 border-t border-ink-900/[0.07] bg-white px-6 py-3.5 sm:px-8">
          {confirmReject ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-medium text-ink-950">
                Reject {firstName}? They’ll be notified by email.
              </p>
              <div className="flex gap-2">
                <button type="button" className="btn-ghost text-sm" onClick={() => setConfirmReject(false)} disabled={busy}>
                  Keep reviewing
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => act('rejected')}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-rust px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:brightness-95 active:scale-[0.98] disabled:opacity-40"
                >
                  {busy ? 'Rejecting…' : 'Yes, reject'}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button type="button" className="btn-ghost text-sm" onClick={onClose}>
                Close
              </button>

              {canDecide && profile && (
                <div className="flex flex-wrap items-center justify-end gap-2">
                  {isHR && (
                    <div className="relative">
                      <select
                        aria-label="Move applicant to another stage"
                        className="input w-auto appearance-none py-2.5 pl-3 pr-8 text-sm"
                        value={app.status}
                        disabled={busy}
                        onChange={(e) => act(e.target.value)}
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>
                            Move to: {s}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        size={14}
                        className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-900/40"
                      />
                    </div>
                  )}

                  {app.status !== 'rejected' && app.status !== 'hired' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmReject(true)}
                      className="btn-ghost text-sm text-rust hover:border-rust/30 hover:bg-rust-light"
                    >
                      Reject
                    </button>
                  )}

                  {app.status !== 'shortlisted' && (
                    <button type="button" disabled={busy} onClick={() => act('shortlisted')} className="btn-signal text-sm">
                      {busy ? 'Saving…' : 'Shortlist candidate'}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </footer>
      </div>
    </div>,
    document.body
  );
}