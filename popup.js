import { findByTitle } from './search.js';

const LABEL = { exact: 'Exact title match', close: 'Close match', possible: 'Possible match, check carefully', weak: 'Weak match' };

function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== false && v != null) e.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid != null) e.append(kid.nodeType ? kid : document.createTextNode(kid));
  return e;
}

const out = h('div', { 'aria-live': 'polite' });
const input = h('textarea', { placeholder: 'Paste or type the paper title', 'aria-label': 'Paper title' });

function card(r) {
  const copy = h('button', { type: 'button' }, 'Copy');
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(r.doi); copy.textContent = 'Copied'; } catch (e) { copy.textContent = 'Select and copy'; }
    setTimeout(() => (copy.textContent = 'Copy'), 1500);
  });
  const meta = [r.authors, r.journal, r.year].filter(Boolean).join(' · ');
  return h('div', { class: 'res' },
    h('span', { class: 'badge ' + r.match }, LABEL[r.match]),
    h('div', { class: 't' }, r.title),
    h('div', { class: 'm' }, meta),
    h('div', { class: 'doi' }, h('code', {}, r.doi), copy,
      h('a', { href: 'https://doi.org/' + r.doi, target: '_blank', rel: 'noopener noreferrer' }, 'Open')));
}

async function run() {
  out.replaceChildren(h('div', { class: 'sub' }, 'Searching…'));
  const r = await findByTitle(input.value);
  out.replaceChildren();
  if (r.status === 'error') {
    out.append(h('div', { class: 'res' }, r.error === 'short' ? 'Type at least a few words of the title.' : 'Could not search (network or Crossref problem). This is not a result.'));
    return;
  }
  if (!r.results.length) { out.append(h('div', { class: 'res' }, 'No match found in Crossref. Some papers (books, reports, older or local journals) have no DOI.')); return; }
  for (const x of r.results) out.append(card(x));
  out.append(h('p', { class: 'sub' }, 'Always compare the title, authors and year with your paper before using a DOI.'));
}

document.getElementById('app').append(
  h('h1', {}, 'DOI'), h('div', { class: 'sub' }, 'Type a paper’s title to find its DOI.'), input,
  h('button', { type: 'button', class: 'go', onclick: run }, 'Find DOI'), out,
  h('p', { class: 'sub' }, 'Data: Crossref. Only the title you type is sent.'));
input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); run(); } });
input.focus();
