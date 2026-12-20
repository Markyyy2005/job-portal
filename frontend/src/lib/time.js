// Small date helpers shared by the applicant pages.

export function timeAgo(iso) {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} hour${hr === 1 ? '' : 's'} ago`;
  const days = Math.floor(hr / 24);
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

// "in 2 hours", "tomorrow", "in 5 days", or "ended" for a moment in the past.
export function untilLabel(iso) {
  const diff = new Date(iso).getTime() - Date.now();
  if (diff < 0) return 'ended';
  const min = Math.round(diff / 60000);
  if (min < 60) return `in ${Math.max(min, 1)} min`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `in ${hr} hour${hr === 1 ? '' : 's'}`;
  const days = Math.round(hr / 24);
  if (days === 1) return 'tomorrow';
  return `in ${days} days`;
}