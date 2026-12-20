/**
 * Criteria-based weighted scoring engine (SRS 3.2.1 "Score & Rank Candidates").
 *
 * screening_criteria (JSONB on job_postings) is an array of
 *   { keyword: string, weight: number, required?: boolean }
 * The score is the percentage of total available weight matched by
 * keywords found in the resume's parsed_text (case-insensitive).
 *
 * A criterion marked `required: true` acts as a hard gate: if a resume is
 * missing that keyword entirely, the application is auto-flagged
 * (score forced to 0, autoRejected: true) even if other keywords match,
 * so HR can immediately see which candidates fail a must-have requirement
 * instead of having to read every resume.
 *
 * pg returns JSONB columns already parsed as JS values (arrays/objects),
 * not JSON strings — so this accepts either an array directly or a JSON
 * string, rather than assuming JSON.parse() is always needed.
 *
 * Returns { score: null, ... } if the resume has no parsed_text (e.g. an
 * unparsed "scanned" resume awaiting OCR/manual review) so it can be
 * flagged for HR follow-up rather than silently scored as 0.
 */
function normalizeCriteria(screeningCriteria) {
  let criteria = screeningCriteria;
  if (typeof criteria === 'string') {
    try {
      criteria = JSON.parse(criteria);
    } catch {
      criteria = [];
    }
  }
  if (!Array.isArray(criteria)) criteria = [];
  return criteria
    .map((c) => ({
      keyword: String(c.keyword || '').trim(),
      weight: Number(c.weight) || 0,
      required: Boolean(c.required),
    }))
    .filter((c) => c.keyword);
}

function scoreApplication(parsedText, screeningCriteria) {
  const criteria = normalizeCriteria(screeningCriteria);

  if (!parsedText) {
    return { score: null, matched: [], missing: criteria, requiredMissing: criteria.filter((c) => c.required), autoRejected: false };
  }

  if (criteria.length === 0) {
    return { score: 0, matched: [], missing: [], requiredMissing: [], autoRejected: false };
  }

  const haystack = parsedText.toLowerCase();
  const matched = [];
  const missing = [];

  for (const c of criteria) {
    if (haystack.includes(c.keyword.toLowerCase())) matched.push(c);
    else missing.push(c);
  }

  const requiredMissing = missing.filter((c) => c.required);
  const totalWeight = criteria.reduce((sum, c) => sum + c.weight, 0);
  const matchedWeight = matched.reduce((sum, c) => sum + c.weight, 0);

  let score = totalWeight === 0 ? 0 : Math.round((matchedWeight / totalWeight) * 1000) / 10;
  const autoRejected = requiredMissing.length > 0;
  if (autoRejected) score = 0; // hard gate: missing a must-have requirement

  return { score, matched, missing, requiredMissing, autoRejected };
}

module.exports = { scoreApplication };