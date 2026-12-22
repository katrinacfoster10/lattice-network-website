/* ============================================================
   THE LATTICE — Opportunity Index (/opportunity-index)

   Four steps, all in the visitor's browser. Nothing is sent anywhere.

   SAVING, two layers:
   1. Every change is kept in localStorage, so a refresh loses nothing.
   2. "Save a copy" downloads a readable HTML file with the entries
      embedded in <script id="data">. "Open a saved copy" reads it back.
      Files saved from the original ChatGPT version use the same id and
      shape, so they open here too.

   Saved entries refer to CRITERIA and RISKS by position. Reordering or
   removing one would scramble people's saved work: only add to the end,
   and update normalise() if you do.
   ============================================================ */

(function () {
  'use strict';

  const CRITERIA = [
    ['Financial return', 'Is the compensation worth the full commitment?', 'What is the fee once I include preparation, travel and follow-up?'],
    ['Income stability', 'Does this give me the predictability or income mix I need?', 'When is payment guaranteed, and how much would I depend on this one client?'],
    ['Time commitment', 'Can I manage the actual hours, including busy periods?', 'What did the busiest month look like for the last person in this role?'],
    ['Flexibility and autonomy', 'Can I choose when, where and how I work?', 'What would you expect from me on days I work elsewhere?'],
    ['Energy and enjoyment', 'Would I enjoy an ordinary Tuesday doing this work?', 'Which parts of the work would I look forward to six months from now?'],
    ['Values alignment', 'Do I respect how these people work and make decisions?', 'How did the team handle a recent disagreement?'],
    ['Impact and contribution', 'Will I have enough influence to make a difference?', 'Which decisions would I have a say in?'],
    ['Expertise', 'Would I use the capabilities I want to be known for?', 'What specific problem are you counting on me to solve?'],
    ['Learning and growth', 'Does this stretch me in a direction I want to explore?', 'What would I learn here that I can’t learn in my current work?'],
    ['Relationships and visibility', 'Would I work with people or sectors I want to know better?', 'Who would I actually work with and how often?'],
    ['Strategic direction', 'Does this move me towards the portfolio I want in three years?', 'What kind of work is this likely to lead to?'],
    ['Portfolio compatibility', 'Can I protect my other commitments and time outside work?', 'When two roles get busy at once, what would have to give?']
  ];
  const RISKS = [
    ['Conflicts of interest', 'Could this conflict with another client, board or duty?', 'Which overlaps need to be disclosed or resolved, and with whom?'],
    ['Reputational exposure', 'Am I comfortable being publicly associated with this organization?', 'What do I want to verify about the organization and its leadership?'],
    ['Contractual restrictions', 'Could the terms limit other work I do or want to pursue?', 'Which terms could restrict future clients, outside roles or ownership of my work?']
  ];
  const PRIORITIES = ['Non-negotiable', 'Important', 'Nice to have', 'Not relevant to me right now'];
  const RATINGS = ['Exceeds', 'Meets', 'Falls short', 'Unknown', 'N/A'];
  const CHECKS = ['Clear', 'Unsure', 'Concern'];
  const DECISIONS = ['Undecided', 'Pursue', 'Negotiate', 'Test', 'Pause', 'Decline'];
  const PROMPTS = ['Why am I considering it?', 'What do I know, and what am I assuming?', 'What would I need to clarify or negotiate before saying yes?', 'What would I have to make less time for?'];
  const TONES = { r: ['great', 'good', 'short', 'question', 'neutral'], k: ['good', 'question', 'short'] };
  const STEPS = ['priorities', 'compare', 'questions', 'mix'];
  const STEP_NAMES = ['My priorities', 'Compare opportunities', 'Follow-up questions', 'Portfolio mix'];
  const HOME = 'https://thelattice.ca/opportunity-index';
  const KEY = 'lattice-opportunity-index';
  const COPY_KEY = KEY + '-copy';

  const $ = id => document.getElementById(id);
  const esc = x => String(x ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

  /* ---------------- State ---------------- */

  const newOffer = size => ({ name: '', r: Array(size).fill(-1), k: RISKS.map(() => -1), note: '', answers: [], hours: null, pay: null, include: false, decision: 0 });
  const blank = () => ({ version: 1, page: 0, p: CRITERIA.map(() => 1), custom: [], offers: [newOffer(12), newOffer(12)], current: [], limit: null, target: null, reflection: '' });

  /* Rebuild from known fields only: a saved file is outside input. */
  function normalise(raw) {
    if (!raw || !Array.isArray(raw.p) || !Array.isArray(raw.offers)) return null;
    const list = x => Array.isArray(x) ? x : [];
    const text = x => typeof x === 'string' ? x : '';
    const num = x => typeof x === 'number' && isFinite(x) && x >= 0 ? x : null;
    const pick = (v, min, max, other) => Number.isInteger(v) && v >= min && v <= max ? v : other;
    const s = blank();
    s.custom = list(raw.custom).map(text).filter(Boolean);
    const size = CRITERIA.length + s.custom.length;
    s.p = Array.from({ length: size }, (_, i) => pick(raw.p[i], 0, 3, 1));
    s.offers = raw.offers.filter(Boolean).map(o => ({
      name: text(o.name), note: text(o.note), answers: list(o.answers).map(text),
      r: Array.from({ length: size }, (_, i) => pick(list(o.r)[i], -1, 4, -1)),
      k: RISKS.map((_, i) => pick(list(o.k)[i], -1, 2, -1)),
      hours: num(o.hours), pay: num(o.pay), include: o.include === true, decision: pick(o.decision, 0, 5, 0)
    }));
    if (!s.offers.length) s.offers.push(newOffer(size));
    s.current = list(raw.current).filter(Boolean).map(c => ({ name: text(c.name), hours: num(c.hours), pay: num(c.pay) }));
    s.limit = num(raw.limit);
    s.target = num(raw.target);
    s.reflection = text(raw.reflection);
    s.page = pick(raw.page, 0, 3, 0);
    return s;
  }

  const sample = () => normalise({
    p: [1, 1, 1, 0, 2, 0, 1, 1, 2, 2, 1, 0],
    offers: [
      { name: 'Fractional COO', r: [0, 0, 1, 2, 1, 1, 0, 1, 1, 1, 1, 2], k: [0, 0, 1], note: 'Would the CEO agree to a deputy on my days off?', hours: 64, pay: 9200 },
      { name: 'Advisory retainer', r: [1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1], k: [0, 0, 0], note: 'Confirm the fixed days in writing.', hours: 28, pay: 4000, include: true },
      { name: 'Board seat', r: [2, 2, 3, 3, 0, 1, 0, 1, 0, 0, 0, 3], k: [1, 0, 0], note: 'Ask for the board calendar and check client overlap.', hours: 8, pay: 500, include: true }
    ],
    current: [{ name: 'Existing client', hours: 48, pay: 6000 }, { name: 'Volunteer board', hours: 12, pay: 0 }],
    limit: 100, target: 10000,
    reflection: 'Could the retainer and the board seat work together during a busy committee month?'
  });

  /* ---------------- Saving ---------------- */

  let storageWorks = true;
  function read(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); storageWorks = true; }
    catch (e) { storageWorks = false; }
  }
  /* Through normalise() so key order never makes identical work look changed. */
  const content = s => JSON.stringify({ ...normalise(s), page: 0 });

  let own = normalise(read(KEY)) || blank();
  let copy = read(COPY_KEY);          // { at, content } of the last file saved
  let state = own;
  const inExample = () => state !== own;
  const isEmpty = () => content(own) === content(blank());

  function keep() {
    if (inExample()) return;
    write(KEY, own);
    paintStatus();
  }

  function paintStatus() {
    const saved = copy && copy.content === content(own);
    let message;
    if (isEmpty()) message = '<b>Save a copy before you leave.</b> It’s the only way to move your work to another device.';
    else if (saved) message = '<b>Copy saved.</b> Nothing has changed since ' + esc(new Date(copy.at).toLocaleString('en-CA', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }));
    else if (!storageWorks) message = '<b>Not saved.</b> This browser can’t hold your work, so save a copy before you close this page.';
    else if (copy) message = '<b>Changed since your last copy.</b> Save a new one before you leave.';
    else message = '<b>No copy saved yet.</b> Your work is only in this browser.';
    if ($('oi-status').innerHTML !== message) $('oi-status').innerHTML = message;
    $('oi-save').disabled = isEmpty();
    $('oi-clear').hidden = isEmpty() || inExample();
    $('oi-bar').classList.toggle('needs-save', !isEmpty() && !saved);
  }

  function download() {
    const now = new Date();
    const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-');
    const data = JSON.stringify(own).replace(/</g, '\\u003c');
    const html = '<!doctype html><html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>My Opportunity Index</title><style>' +
      'body{font:16px/1.5 Inter,Arial,sans-serif;color:#3c4658;max-width:1000px;margin:auto;padding:24px}h1,h2,h3{font-family:Newsreader,Georgia,serif;color:#0b1b3a}table{border-collapse:collapse;width:100%}th,td{text-align:left;vertical-align:top;padding:6px 8px;border-bottom:1px solid #dbe0eb}.how{background:#f3f4f6;border-left:3px solid #2147e7;padding:14px 18px}.scroll{overflow-x:auto}</style></head><body>' +
      '<p class="how"><b>This is your saved copy.</b> To keep working on it, go to <a href="' + HOME + '">thelattice.ca/opportunity-index</a>, choose “Open a saved copy” and pick this file.</p>' +
      summary(own) + '<script type="application/json" id="data">' + data + '</scr' + 'ipt></body></html>';
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
    link.download = 'Opportunity-Index-' + day + '.html';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    copy = { at: now.toISOString(), content: content(own) };
    write(COPY_KEY, copy);
    paintStatus();
    toast('Look for ' + link.download + ' in your downloads.');
  }

  async function openCopy(file) {
    let loaded = null;
    try {
      const doc = new DOMParser().parseFromString(await file.text(), 'text/html');
      loaded = normalise(JSON.parse(doc.getElementById('data').textContent));
    } catch (e) { /* reported below */ }
    if (!loaded) return toast('That file isn’t a saved Opportunity Index. Your current work hasn’t changed.');
    const before = own;
    own = state = loaded;
    show(own.page);
    keep();
    toast('Your saved copy is open.', before);
  }

  /* ---------------- Undo message ---------------- */

  let undoTo = null, toastTimer;
  function toast(message, before) {
    undoTo = before ? JSON.stringify(before) : null;
    $('oi-toast-text').textContent = message;
    $('oi-undo').hidden = !undoTo;
    $('oi-toast').hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { $('oi-toast').hidden = true; }, undoTo ? 15000 : 7000);
  }
  function undo() {
    const restored = normalise(JSON.parse(undoTo));
    if (undoInExample) state = restored; else own = state = restored;
    $('oi-toast').hidden = true;
    show(state.page);
    keep();
  }
  let undoInExample = false;
  function removing(message, change) {
    const before = JSON.parse(JSON.stringify(state));
    undoInExample = inExample();
    change();
    show(state.page, true);
    keep();
    toast(message, before);
  }

  /* ---------------- Shared pieces ---------------- */

  const criteria = s => CRITERIA.concat(s.custom.map(name => [name, 'My own criterion', 'What would make this workable for me?']));
  const active = s => s.p.map((_, i) => i).filter(i => s.p[i] !== 3).sort((a, b) => s.p[a] - s.p[b]);
  const title = (o, i) => o.name.trim() || 'Opportunity ' + (i + 1);
  const workName = (c, i) => c.name.trim() || 'Current work ' + (i + 1);
  const cash = new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 2, minimumFractionDigits: 0 });
  const hoursText = n => Number(n.toFixed(2)).toLocaleString('en-CA') + ' h';

  function choose(path, label, options, value, tone) {
    return '<select data-bind="' + path + '" data-int aria-label="' + esc(label) + '"' + (tone ? ' data-tone="' + tone + '" class="' + (TONES[tone][value] || '') + '"' : '') + '>' +
      options.map(([v, name]) => '<option value="' + v + '"' + (v === value ? ' selected' : '') + '>' + name + '</option>').join('') + '</select>';
  }
  const numbered = names => names.map((name, i) => [i, name]);
  const amount = (path, label, value) => '<input class="amount" type="number" inputmode="decimal" min="0" step="any" placeholder="—" data-bind="' + path + '" data-num aria-label="' + esc(label) + '" value="' + esc(value) + '">';
  const heading = (n, name, intro) => '<h2 id="oi-heading" tabindex="-1">' + name + '</h2><p class="oi-intro">' + intro + '</p>';
  function moves(step) {
    return '<div class="oi-moves">' + (step ? '<button class="btn oi-plain" data-go="' + (step - 1) + '">Back: ' + STEP_NAMES[step - 1] + '</button>' : '<span></span>') +
      (step < 3 ? '<button class="btn btn-cobalt" data-go="' + (step + 1) + '">Next: ' + STEP_NAMES[step + 1] + '</button>' : '') + '</div>';
  }

  function facts(s, o) {
    const ids = active(s), must = ids.filter(i => s.p[i] === 0);
    const count = v => must.filter(i => o.r[i] === v).length;
    const flags = [[2, 'unmet'], [3, 'unknown'], [4, 'N/A'], [-1, 'unrated']].filter(([v]) => count(v)).map(([v, word]) => count(v) + ' ' + word);
    const pending = ids.filter(i => o.r[i] === 3 || o.r[i] === -1).length;
    const open = o.k.filter(v => v !== 0).length;
    return '<b>' + (must.length ? [count(0) + count(1) + ' of ' + must.length + ' met', ...flags].join(' · ') : 'None set') + '</b><small>' +
      pending + (pending === 1 ? ' rating' : ' ratings') + ' to settle · ' + open + (open === 1 ? ' risk check' : ' risk checks') + ' open</small>';
  }

  function followUps(s, o) {
    const all = criteria(s), items = [], strengths = [];
    for (const i of active(s)) {
      const v = o.r[i];
      if (v === 0) strengths.push(esc(all[i][0]));
      if (v === 0 || v === 1 || (v === 4 && s.p[i] !== 0)) continue;
      items.push('<li><b>' + esc(all[i][0]) + '</b> · ' + PRIORITIES[s.p[i]] + ' · ' + (RATINGS[v] || 'Unrated') + '<br>' +
        (v === 4 ? 'Does this firm condition really fall outside the scope of this offer?' : all[i][2]) + '</li>');
    }
    RISKS.forEach((q, i) => {
      if (o.k[i] !== 0) items.push('<li><b>' + q[0] + '</b> · ' + (CHECKS[o.k[i]] || 'Unrated') + '<br>' + q[2] + '</li>');
    });
    return (strengths.length ? '<p>Exceeds expectations: ' + strengths.join(', ') + '</p>' : '') +
      (items.length ? '<ul>' + items.join('') + '</ul>' : '<p>No open questions from your ratings.</p>') +
      (o.note ? '<p><b>Next step</b> · ' + esc(o.note) + '</p>' : '');
  }

  function sum(items, key) {
    if (items.some(x => x[key] === null)) return null;
    return Math.round(items.reduce((total, x) => total + x[key], 0) * 100) / 100;
  }
  function gap(total, target, isTime) {
    if (total === null) return 'Incomplete';
    if (target === null) return 'No target set';
    const d = Math.round((target - total) * 100) / 100;
    if (!d) return isTime ? 'At capacity' : 'At target';
    const text = isTime ? hoursText(Math.abs(d)) + (d > 0 ? ' available' : ' over capacity') : cash.format(Math.abs(d)) + (d > 0 ? ' below target' : ' above target');
    return '<b class="' + ((isTime ? d < 0 : d > 0) ? 'warn' : 'okay') + '">' + text + '</b>';
  }
  function totalsTable(s) {
    const chosen = s.offers.filter(o => o.include), all = [...s.current, ...chosen];
    const line = (label, items) => {
      const h = sum(items, 'hours'), p = sum(items, 'pay');
      return '<tr><th scope="row">' + label + '</th><td>' + (h === null ? 'Hours missing' : hoursText(h)) + '</td><td>' + (p === null ? 'Pay missing' : cash.format(p)) + '</td></tr>';
    };
    return '<table><thead><tr><th>Monthly totals</th><th>Hours</th><th>Income (CAD)</th></tr></thead><tbody>' +
      line('Current work', s.current) + line('Selected opportunities', chosen) + line('Combined portfolio', all) +
      '<tr class="summary"><th scope="row">Against my targets</th><td>' + gap(sum(all, 'hours'), s.limit, true) + '</td><td>' + gap(sum(all, 'pay'), s.target, false) + '</td></tr></tbody></table>';
  }

  /* ---------------- The four steps ---------------- */

  const prompt = q => '<th scope="row"><details><summary>' + esc(q[0]) + '</summary><small>' + esc(q[1]) + '</small></details></th>';

  function prioritiesStep() {
    return heading(1, 'What matters to you?', 'Everything starts as <b>Important</b>, so change only the rows that need it. “Not relevant” hides a row for every offer. Select a name to see a question that can help you decide.') +
      '<table class="oi-priorities"><tbody>' + criteria(state).map((q, i) => '<tr>' + prompt(q) + '<td>' + choose('p.' + i, q[0], numbered(PRIORITIES), state.p[i]) +
        (i >= CRITERIA.length ? '<button class="oi-link" data-act="dropCriterion" data-i="' + (i - CRITERIA.length) + '" aria-label="Remove ' + esc(q[0]) + '">Remove</button>' : '') + '</td></tr>').join('') +
      '</tbody></table><form id="oi-add" class="oi-add"><label for="oi-custom">Add your own criterion</label><div><input id="oi-custom" maxlength="100" placeholder="For example, travel at most once a month" required><button class="btn oi-plain">Add</button></div></form>' + moves(0);
  }

  function compareStep() {
    const offers = state.offers, all = criteria(state);
    const row = (label, cell) => '<tr>' + label + offers.map((o, j) => '<td>' + cell(o, j) + '</td>').join('') + '</tr>';
    const plain = name => '<th scope="row">' + name + '</th>';
    const group = name => '<tr class="section"><th scope="rowgroup">' + name + '</th><td colspan="' + offers.length + '"></td></tr>';
    const rating = (q, key, i) => row(prompt(q), (o, j) => choose('offers.' + j + '.' + key + '.' + i, title(o, j) + ', ' + q[0], [[-1, 'Unrated'], ...numbered(key === 'r' ? RATINGS : CHECKS)], o[key][i], key));
    let rows = '<tr class="summary">' + plain('Non-negotiables') + offers.map((o, j) => '<td id="oi-facts-' + j + '">' + facts(state, o) + '</td>').join('') + '</tr>' +
      row(plain('Hours / month'), (o, j) => amount('offers.' + j + '.hours', title(o, j) + ' monthly hours', o.hours)) +
      row(plain('Pay / month (CAD)'), (o, j) => amount('offers.' + j + '.pay', title(o, j) + ' monthly pay', o.pay)) +
      row(plain('Current decision'), (o, j) => choose('offers.' + j + '.decision', title(o, j) + ' decision', numbered(DECISIONS), o.decision));
    for (let p = 0; p < 3; p++) {
      const ids = active(state).filter(i => state.p[i] === p);
      if (ids.length) rows += group(PRIORITIES[p]) + ids.map(i => rating(all[i], 'r', i)).join('');
    }
    rows += group('Risk checks') + RISKS.map((q, i) => rating(q, 'k', i)).join('') +
      row(plain('Next step (optional)'), (o, j) => '<textarea rows="3" data-bind="offers.' + j + '.note" aria-label="' + esc(title(o, j)) + ' next step">' + esc(o.note) + '</textarea>') +
      row(plain('Remove an offer'), (o, j) => '<button class="oi-link" data-act="dropOffer" data-i="' + j + '" aria-label="Remove ' + esc(title(o, j)) + '">Remove</button>');
    return heading(2, 'How do the offers compare?', 'Name each opportunity at the top of its column, then rate it. Choose Unknown when you’re missing information, and N/A when a criterion doesn’t apply.') +
      '<div class="oi-tools"><button class="btn oi-plain" data-act="addOffer">Add an opportunity</button></div>' +
      '<div class="oi-scroll" id="oi-matrix" tabindex="0" role="region" aria-label="Comparison table"><table style="min-width:' + (190 + offers.length * 160) + 'px"><thead><tr><th>My criteria</th>' +
      offers.map((o, j) => '<th><input data-bind="offers.' + j + '.name" maxlength="80" aria-label="Name of opportunity ' + (j + 1) + '" placeholder="Name opportunity ' + (j + 1) + '" value="' + esc(o.name) + '"></th>').join('') +
      '</tr></thead><tbody>' + rows + '</tbody></table></div>' + moves(1);
  }

  function questionsStep() {
    return heading(3, 'What do you still need to know?', 'These questions come from anything you rated Falls short, Unknown or left blank. Take them into your next conversation.') +
      state.offers.map((o, j) => '<section class="oi-offer"><h3>' + esc(title(o, j)) + '</h3><p class="oi-facts">' + facts(state, o) + '</p>' + followUps(state, o) +
        '<details' + (o.answers.some(Boolean) ? ' open' : '') + '><summary>Explore this opportunity further (optional)</summary>' +
        PROMPTS.map((q, i) => '<label>' + q + '<textarea rows="2" data-bind="offers.' + j + '.answers.' + i + '">' + esc(o.answers[i]) + '</textarea></label>').join('') + '</details></section>').join('') +
      '<label class="oi-reflect">If I take on one or more of these, what changes elsewhere in my work or personal life?<textarea rows="3" placeholder="Optional" data-bind="reflection">' + esc(state.reflection) + '</textarea></label>' + moves(2);
  }

  function mixStep() {
    const group = name => '<tr class="section"><th scope="rowgroup">' + name + '</th><td colspan="5"></td></tr>';
    const line = (id, head, control, path, name, x) => '<tr><th scope="row">' + head + '</th><td>' + control + '</td><td>' + amount(path + '.hours', name + ' monthly hours', x.hours) + '</td><td>' + amount(path + '.pay', name + ' monthly pay', x.pay) + '</td><td id="oi-time-' + id + '"></td><td id="oi-pay-' + id + '"></td></tr>';
    return heading(4, 'What fits in a month?', 'Add the work you already do, including unpaid commitments, then tick the offers you want to try together. Include prep and travel, and average irregular fees over the months they cover.') +
      '<div class="oi-targets"><label>Hours available per month' + amount('limit', 'Hours available per month', state.limit) + '</label><label>Monthly income target (CAD)' + amount('target', 'Monthly income target in Canadian dollars', state.target) + '</label></div>' +
      '<div id="oi-totals" aria-live="polite"></div><div id="oi-issues"></div>' +
      '<div class="oi-scroll oi-mix" tabindex="0" role="region" aria-label="Work in this mix"><table><thead><tr><th>Work</th><th>In this mix</th><th>Hours / month</th><th>CAD / month</th><th>Share of time</th><th>Share of income</th></tr></thead><tbody>' +
      group('Current work') + state.current.map((c, i) => line(i, '<input data-bind="current.' + i + '.name" maxlength="80" aria-label="Name of current work ' + (i + 1) + '" placeholder="Current work ' + (i + 1) + '" value="' + esc(c.name) + '">',
        '<button class="oi-link" data-act="dropCurrent" data-i="' + i + '" aria-label="Remove ' + esc(workName(c, i)) + '">Remove</button>', 'current.' + i, workName(c, i), c)).join('') +
      '<tr><th><button class="oi-link" data-act="addCurrent">Add current work</button></th><td colspan="5"><small>Current work always counts towards the totals.</small></td></tr>' +
      group('Opportunities') + state.offers.map((o, j) => line(state.current.length + j, esc(title(o, j)) + '<small>' + DECISIONS[o.decision] + '</small>',
        '<label class="oi-tick"><input type="checkbox" data-bind="offers.' + j + '.include" aria-label="Include ' + esc(title(o, j)) + '"' + (o.include ? ' checked' : '') + '> Include</label>', 'offers.' + j, title(o, j), o)).join('') +
      '</tbody></table></div>' +
      (inExample() ? '' : '<div class="oi-finish"><h3>Save a copy before you go</h3><p>The file is easy to read on its own, and you can open it here later to pick up where you left off.</p><button class="btn btn-cobalt" data-act="save">Save a copy</button> <button class="btn oi-plain" data-act="print">Print or save as PDF</button></div>') + moves(3);
  }

  function refreshMix() {
    const all = [...state.current, ...state.offers];
    const counted = all.filter((x, i) => i < state.current.length || x.include);
    const h = sum(counted, 'hours'), p = sum(counted, 'pay');
    $('oi-totals').innerHTML = totalsTable(state) + (h === null || p === null ? '<p class="warn">Some hours or pay are missing for the work you’ve included. Use 0 for unpaid work.</p>' : '');
    const share = (value, total) => {
      if (!total || value === null) return '—';
      const pct = value / total * 100;
      return pct.toFixed(0) + '%<div class="track"><div style="width:' + pct + '%"></div></div>';
    };
    all.forEach((x, i) => {
      const on = counted.includes(x);
      $('oi-time-' + i).innerHTML = on ? share(x.hours, h) : '—';
      $('oi-pay-' + i).innerHTML = on ? share(x.pay, p) : '—';
    });
    $('oi-issues').innerHTML = state.offers.map((o, j) => {
      if (!o.include) return '';
      const unmet = active(state).filter(i => state.p[i] === 0 && o.r[i] === 2).map(i => esc(criteria(state)[i][0]));
      const flags = [];
      if (unmet.length) flags.push('falls short on ' + unmet.join(', '));
      if (o.k.includes(2)) flags.push('has a risk marked Concern');
      if (o.decision === 5) flags.push('is marked Decline but included in this mix');
      return flags.length ? '<p><b>' + esc(title(o, j)) + '</b> ' + flags.join(' · ') + '</p>' : '';
    }).join('');
  }

  /* ---------------- Readable summary: saved file and print ---------------- */

  function summary(s) {
    const all = criteria(s), names = s.offers.map((o, j) => '<th>' + esc(title(o, j)) + '</th>').join('');
    const row = (label, cell) => '<tr><th>' + esc(label) + '</th>' + s.offers.map((o, j) => '<td>' + cell(o, j) + '</td>').join('') + '</tr>';
    const h = v => v === null ? '—' : hoursText(v), p = v => v === null ? '—' : cash.format(v);
    return '<h1>Opportunity Index</h1><h2>Compare opportunities</h2><div class="scroll"><table><thead><tr><th>My criteria</th>' + names + '</tr></thead><tbody>' +
      row('Hours / month', o => h(o.hours)) + row('Pay / month (CAD)', o => p(o.pay)) + row('Current decision', o => DECISIONS[o.decision]) +
      active(s).map(i => row(all[i][0] + ' (' + PRIORITIES[s.p[i]] + ')', o => RATINGS[o.r[i]] || 'Unrated')).join('') +
      RISKS.map((q, i) => row('Risk: ' + q[0], o => CHECKS[o.k[i]] || 'Unrated')).join('') + '</tbody></table></div>' +
      '<h2>Follow-up questions</h2>' + s.offers.map((o, j) => '<h3>' + esc(title(o, j)) + '</h3>' + followUps(s, o) +
        PROMPTS.map((q, i) => o.answers[i] ? '<p><b>' + q + '</b><br>' + esc(o.answers[i]) + '</p>' : '').join('')).join('') +
      (s.reflection ? '<p><b>What changes elsewhere</b><br>' + esc(s.reflection) + '</p>' : '') +
      '<h2>Portfolio mix</h2>' + totalsTable(s) + '<div class="scroll"><table><thead><tr><th>Work</th><th>In this mix</th><th>Hours / month</th><th>CAD / month</th></tr></thead><tbody>' +
      s.current.map((c, i) => '<tr><th>' + esc(workName(c, i)) + '</th><td>Current</td><td>' + h(c.hours) + '</td><td>' + p(c.pay) + '</td></tr>').join('') +
      s.offers.map((o, j) => '<tr><th>' + esc(title(o, j)) + '</th><td>' + (o.include ? 'Yes' : 'No') + '</td><td>' + h(o.hours) + '</td><td>' + p(o.pay) + '</td></tr>').join('') + '</tbody></table></div>';
  }

  /* ---------------- Drawing and navigation ---------------- */

  function show(page, stay) {
    state.page = page;
    $('oi-stage').innerHTML = [prioritiesStep, compareStep, questionsStep, mixStep][page]();
    if (page === 3) refreshMix();
    document.querySelectorAll('#oi-steps a').forEach((a, i) => i === page ? a.setAttribute('aria-current', 'step') : a.removeAttribute('aria-current'));
    $('oi-example').hidden = !inExample();
    $('oi-bar').hidden = inExample();
    $('oi-demo').textContent = inExample() ? 'Back to my own' : 'See a worked example';
    if (!stay && location.hash !== '#' + STEPS[page] && (page || location.hash)) history.pushState(null, '', '#' + STEPS[page]);
    paintStatus();
  }
  function go(page) {
    show(page);
    keep();
    $('oi-heading').focus({ preventScroll: true });
    $('oi-steps').scrollIntoView({ block: 'start' });
  }
  function toggleExample() {
    $('oi-toast').hidden = true;
    state = inExample() ? own : sample();
    show(state === own ? own.page : 1);
    $(inExample() ? 'oi-example' : 'oi-steps').scrollIntoView({ block: 'start' });
  }

  const actions = {
    save: download,
    print: () => window.print(),
    demo: toggleExample,
    undo,
    open: () => $('oi-file').click(),
    clear() {
      undoInExample = false;
      const before = own;
      own = state = blank();
      /* The copy record holds the entries too, so it has to go as well. */
      copy = null;
      try { localStorage.removeItem(COPY_KEY); } catch (e) { /* storage unavailable: nothing was kept */ }
      show(0);
      keep();
      toast('Your entries have been cleared from this browser.', before);
    },
    addOffer() {
      state.offers.push(newOffer(state.p.length));
      show(1, true); keep();
      $('oi-matrix').querySelector('thead th:last-child input').focus();
    },
    dropOffer(i) {
      removing(title(state.offers[i], i) + ' removed.', () => {
        state.offers.splice(i, 1);
        if (!state.offers.length) state.offers.push(newOffer(state.p.length));
      });
    },
    addCurrent() {
      state.current.push({ name: '', hours: null, pay: null });
      show(3, true); keep();
      document.querySelector('[data-bind="current.' + (state.current.length - 1) + '.name"]').focus();
    },
    dropCurrent(i) { removing(workName(state.current[i], i) + ' removed.', () => state.current.splice(i, 1)); },
    dropCriterion(i) {
      removing(state.custom[i] + ' removed.', () => {
        state.custom.splice(i, 1);
        state.p.splice(CRITERIA.length + i, 1);
        state.offers.forEach(o => o.r.splice(CRITERIA.length + i, 1));
      });
    }
  };

  document.addEventListener('click', e => {
    const move = e.target.closest('[data-go]');
    if (move) { e.preventDefault(); return go(Number(move.dataset.go)); }
    const act = e.target.closest('[data-act]');
    if (act) actions[act.dataset.act](Number(act.dataset.i));
  });

  $('oi-stage').addEventListener('input', e => {
    const el = e.target, path = el.dataset.bind;
    if (!path) return;
    const keys = path.split('.'), last = keys.pop();
    const target = keys.reduce((x, k) => x[k], state);
    if (el.type === 'checkbox') target[last] = el.checked;
    else if ('int' in el.dataset) target[last] = Number(el.value);
    else if ('num' in el.dataset) target[last] = el.value !== '' && el.validity.valid ? el.valueAsNumber : null;
    else {
      if (last > 0) for (let i = 0; i < last; i++) target[i] ??= '';
      target[last] = el.value;
    }
    if (el.dataset.tone) el.className = TONES[el.dataset.tone][el.value] || '';
    if (state.page === 1) state.offers.forEach((o, j) => { $('oi-facts-' + j).innerHTML = facts(state, o); });
    if (state.page === 3) refreshMix();
    keep();
  });

  $('oi-stage').addEventListener('submit', e => {
    e.preventDefault();
    const name = $('oi-custom').value.trim();
    if (!name) return;
    state.custom.push(name);
    state.p.push(1);
    state.offers.forEach(o => o.r.push(-1));
    show(0, true); keep();
    $('oi-custom').focus();
  });

  $('oi-file').addEventListener('change', e => {
    if (e.target.files[0]) { undoInExample = false; openCopy(e.target.files[0]); }
    e.target.value = '';
  });

  /* Back and forward buttons move between steps. */
  addEventListener('popstate', () => {
    const page = Math.max(0, STEPS.indexOf(location.hash.slice(1)));
    if (page !== state.page) { show(page, true); keep(); }
  });

  /* The same tool open in a second tab: follow the latest edit instead of
     overwriting it with this tab's older version. */
  addEventListener('storage', e => {
    if (e.key === COPY_KEY) { copy = read(COPY_KEY); paintStatus(); }
    if (e.key !== KEY) return;
    const example = inExample(), page = own.page;
    own = normalise(read(KEY)) || blank();
    own.page = page;
    if (!example) { state = own; show(page, true); }
  });

  addEventListener('beforeunload', e => {
    if (!storageWorks && !isEmpty() && !(copy && copy.content === content(own))) e.preventDefault();
  });
  addEventListener('beforeprint', () => { $('oi-print').innerHTML = summary(state); });
  addEventListener('afterprint', () => { $('oi-print').innerHTML = ''; });

  const asked = STEPS.indexOf(location.hash.slice(1));
  write(KEY, own);
  show(asked >= 0 ? asked : own.page, true);
})();
