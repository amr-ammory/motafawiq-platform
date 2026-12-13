const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

/** Normalize Arabic/Persian text for forgiving search comparisons. */
export function normalizeArabic(text) {
  return String(text ?? '')
    .replace(/[٠-٩]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit)))
    .replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)))
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/ـ/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function subjectText(subject, key) {
  const value = subject?.[key];
  return Array.isArray(value) ? value.join(' ') : String(value ?? '');
}

function categoryMatches(subject, category) {
  if (!category || category === 'الكل') return true;
  const value = subject?.category ?? subject?.categories ?? '';
  return Array.isArray(value) ? value.includes(category) : String(value) === category;
}

/**
 * Rank subjects whose title/keywords/summary contain every query token.
 * Original order is retained for an empty query.
 */
export function rankSubjects(subjects = [], query = '', category = 'الكل') {
  const source = Array.isArray(subjects) ? subjects : [];
  const normalizedQuery = normalizeArabic(query);
  const tokens = normalizedQuery ? normalizedQuery.split(' ').filter(Boolean) : [];
  if (!tokens.length) return source.filter((subject) => categoryMatches(subject, category)).map((subject) => ({ subject, score: 0 }));

  return source
    .map((subject, index) => {
      if (!categoryMatches(subject, category)) return null;
      const title = normalizeArabic(subject?.title);
      const keywords = normalizeArabic(subjectText(subject, 'keywords'));
      const summary = normalizeArabic(subject?.summary);
      const haystack = `${title} ${keywords} ${summary}`;
      if (!tokens.every((token) => haystack.includes(token))) return null;

      const exact = title === normalizedQuery;
      const prefix = !exact && title.startsWith(normalizedQuery);
      const titleIncludes = !exact && !prefix && title.includes(normalizedQuery);
      const titleTokenCount = tokens.filter((token) => title.includes(token)).length;
      let score = 100;
      if (exact) score += 1000;
      else if (prefix) score += 500;
      else if (titleIncludes) score += 250;
      score += titleTokenCount * 30;
      score += tokens.reduce((sum, token) => sum + (keywords.includes(token) ? 8 : 0) + (summary.includes(token) ? 2 : 0), 0);
      return { subject, score, index };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ subject, score }) => ({ subject, score }));
}
