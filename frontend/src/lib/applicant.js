// Helpers for the applicant pages: profile strength and a simple skills match.

const PROFILE_FIELDS = [
  { key: 'phone', label: 'Phone number' },
  { key: 'address', label: 'Address' },
  { key: 'summary', label: 'Professional summary' },
  { key: 'skills', label: 'Skills' },
  { key: 'work_experience', label: 'Work experience' },
  { key: 'education', label: 'Education' },
];

export function profileStrength(profile, resumes, user) {
  const items = PROFILE_FIELDS.map((f) => ({
    key: f.key,
    label: f.label,
    done: Boolean(profile?.[f.key] && String(profile[f.key]).trim()),
  }));
  items.push({ key: 'resume', label: 'Upload a resume', done: (resumes || []).length > 0 });
  items.push({ key: 'photo', label: 'Add a profile photo', done: Boolean(user?.avatar_path) });
  const done = items.filter((i) => i.done).length;
  return { items, percent: Math.round((done / items.length) * 100) };
}

export function profileText(profile) {
  if (!profile) return '';
  return [profile.skills, profile.summary, profile.work_experience, profile.education, profile.certifications]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

// How many of a job's screening keywords appear in the applicant's profile text.
// Returns null when the job has no keywords or the profile has no text to compare.
export function jobMatch(job, text) {
  const keywords = (job.screening_criteria || []).map((c) => String(c.keyword || '').trim().toLowerCase()).filter(Boolean);
  if (keywords.length === 0 || !text) return null;
  const matched = keywords.filter((k) => text.includes(k));
  return { percent: Math.round((matched.length / keywords.length) * 100), matched };
}