// Title search against Crossref. Pure functions so they can be tested without a browser.
export const API = 'https://api.crossref.org';

export function norm(s) {
  return String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/<[^>]*>/g, ' ').replace(/[^a-z0-9Ѐ-ӿ؀-ۿ]+/g, ' ').trim();
}

// Word-overlap similarity (0..1) between what you typed and a result's title.
export function similarity(a, b) {
  const A = new Set(norm(a).split(' ').filter(Boolean));
  const B = new Set(norm(b).split(' ').filter(Boolean));
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const w of A) if (B.has(w)) inter++;
  return inter / (A.size + B.size - inter);
}

export function matchLabel(query, title) {
  if (norm(query) === norm(title)) return 'exact';
  const s = similarity(query, title);
  return s >= 0.7 ? 'close' : s >= 0.5 ? 'possible' : 'weak';
}

function year(item) {
  for (const k of ['issued', 'published-print', 'published-online', 'published']) {
    const y = item[k] && item[k]['date-parts'] && item[k]['date-parts'][0] && item[k]['date-parts'][0][0];
    if (y) return String(y);
  }
  return '';
}

export function parseItem(item, query) {
  const title = (item.title && item.title[0]) || '';
  const authors = (item.author || []).map((a) => [a.given, a.family].filter(Boolean).join(' ') || a.name || '').filter(Boolean);
  return {
    doi: item.DOI || '',
    title,
    authors: authors.length > 4 ? authors.slice(0, 4).join(', ') + ' et al.' : authors.join(', '),
    journal: (item['container-title'] && item['container-title'][0]) || '',
    year: year(item),
    type: item.type || '',
    match: matchLabel(query, title)
  };
}

// Returns { status: 'ok', results } or { status: 'error', error }.
export async function findByTitle(query, fetchFn = fetch) {
  const q = String(query || '').trim().replace(/\s+/g, ' ');
  if (q.length < 8) return { status: 'error', error: 'short' };
  try {
    const r = await fetchFn(`${API}/works?query.bibliographic=${encodeURIComponent(q.slice(0, 400))}&rows=5`);
    if (!r.ok) throw new Error('http ' + r.status);
    const j = await r.json();
    const results = ((j.message && j.message.items) || []).map((i) => parseItem(i, q)).filter((x) => x.doi && x.title);
    const rank = { exact: 0, close: 1, possible: 2, weak: 3 };
    results.sort((a, b) => rank[a.match] - rank[b.match]); // stable: Crossref order kept within a class
    return { status: 'ok', results };
  } catch (e) {
    return { status: 'error', error: 'network' };
  }
}
