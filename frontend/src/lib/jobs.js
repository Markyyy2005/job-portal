// Job display helpers shared by the applicant pages.
export const EMPLOYMENT_TYPES = [
  { value: 'full_time', label: 'Full-time' },
  { value: 'part_time', label: 'Part-time' },
  { value: 'contract', label: 'Contract' },
  { value: 'internship', label: 'Internship' },
];
export const WORK_SETUPS = [
  { value: 'on_site', label: 'On-site' },
  { value: 'remote', label: 'Remote' },
  { value: 'hybrid', label: 'Hybrid' },
];
export const labelOf = (list, value) => list.find((o) => o.value === value)?.label;
export const CHIP = 'inline-flex items-center gap-1 rounded-full bg-ink-900/[0.06] px-2.5 py-1 text-[11px] font-semibold text-ink-900/60';

export function closingLabel(job) {
  if (!job.application_deadline) return null;
  const days = Math.floor((new Date(`${job.application_deadline}T23:59:59`) - new Date()) / 86400000);
  if (days < 0 || days > 7) return null;
  if (days === 0) return 'Closes today';
  if (days === 1) return 'Closes tomorrow';
  return `Closes in ${days} days`;
}

export function formatSalary(job) {
  const fmt = (n) => `\u20B1${Number(n).toLocaleString()}`;
  if (job.salary_min != null && job.salary_max != null) return `${fmt(job.salary_min)} - ${fmt(job.salary_max)}`;
  if (job.salary_min != null) return `From ${fmt(job.salary_min)}`;
  if (job.salary_max != null) return `Up to ${fmt(job.salary_max)}`;
  return null;
}

export function formatDeadline(d) {
  if (!d) return null;
  return new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}