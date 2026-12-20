// Interview ratings are 1-100 (%). Older evaluations were saved out of 10, so fall back to score x 10.
export function ratingOf(item) {
  if (!item) return null;
  if (item.evaluation_rating !== null && item.evaluation_rating !== undefined) return Math.round(Number(item.evaluation_rating));
  if (item.evaluation_score !== null && item.evaluation_score !== undefined) return Math.round(Number(item.evaluation_score) * 10);
  return null;
}

export function ratingTier(value) {
  if (value >= 80) return { label: 'Excellent', text: 'text-sage', bar: 'bg-sage', chip: 'bg-sage-light text-sage' };
  if (value >= 60) return { label: 'Good', text: 'text-signal-dark', bar: 'bg-signal', chip: 'bg-signal/15 text-signal-dark' };
  if (value >= 40) return { label: 'Fair', text: 'text-signal-dark', bar: 'bg-signal/60', chip: 'bg-signal/10 text-signal-dark' };
  return { label: 'Needs improvement', text: 'text-rust', bar: 'bg-rust', chip: 'bg-rust-light text-rust' };
}

export const CRITERIA = [
  { key: 'technical', label: 'Technical skills' },
  { key: 'communication', label: 'Communication' },
  { key: 'problem_solving', label: 'Problem solving' },
  { key: 'culture_fit', label: 'Culture fit' },
];

export const RECOMMENDATIONS = [
  { key: 'hire', label: 'Recommend hiring', short: 'Hire', chip: 'bg-sage-light text-sage', active: 'border-sage bg-sage-light text-sage' },
  { key: 'hold', label: 'Needs another look', short: 'Hold', chip: 'bg-signal/15 text-signal-dark', active: 'border-signal bg-signal/15 text-signal-dark' },
  { key: 'reject', label: 'Do not hire', short: 'Reject', chip: 'bg-rust-light text-rust', active: 'border-rust bg-rust-light text-rust' },
];