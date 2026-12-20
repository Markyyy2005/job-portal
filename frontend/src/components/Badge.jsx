const STYLES = {
  draft: 'bg-ink-900/10 text-ink-900/60',
  open: 'bg-sage-light text-sage',
  closed: 'bg-ink-900/10 text-ink-900/50',
  applied: 'bg-ink-900/10 text-ink-900/70',
  screened: 'bg-signal/20 text-signal-dark',
  shortlisted: 'bg-sage-light text-sage',
  interviewed: 'bg-sage-light text-sage',
  hired: 'bg-sage text-white',
  rejected: 'bg-rust-light text-rust',
};

export default function Badge({ value }) {
  const cls = STYLES[value] || 'bg-ink-900/10 text-ink-900/60';
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${cls}`}>
      {value}
    </span>
  );
}