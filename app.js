const KEY = 'ielts-tracker-v1';
const emptyState = () => ({ days: {}, weeks: {}, scores: [], settings: { examDate: '' } });

function load() {
  try {
    return { ...emptyState(), ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return emptyState();
  }
}

let state = load();
let today = iso(new Date());
const view = {
  tab: 'today',
  day: today < PLAN_START ? PLAN_START : today,
  week: weekStart(today < PLAN_START ? PLAN_START : today),
  month: today.slice(0, 7),
  skill: 'reading',
};

const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (date, opts) => parse(date).toLocaleDateString('en-GB', opts);
const hours = (mins) => `${Math.round((mins / 60) * 10) / 10} h`;

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    toast('Could not save. Free up some storage on this phone.');
  }
}
const day = (d) => (state.days[d] ||= { done: {}, notes: {} });
const week = (w) => (state.weeks[w] ||= { counts: {}, checks: {}, priorities: ['', '', ''] });

function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove('show'), 2500);
}

function navigator_(label, sub, prev, next) {
  return `<div class="nav">
    <button class="icon" data-act="${prev}" aria-label="Previous">‹</button>
    <div><h1>${label}</h1><p>${sub}</p></div>
    <button class="icon" data-act="${next}" aria-label="Next">›</button>
  </div>`;
}

function weekMinimums(w) {
  const wk = state.weeks[w] || { counts: {} };
  return WEEKLY_GOALS.map((g) => {
    const n = wk.counts[g.id] || 0;
    return `<div class="counter ${n >= g.goal ? 'met' : ''}">
      <span>${g.label}</span>
      <b>${n >= g.goal ? '✓ ' : ''}${n} / ${g.goal}</b>
      <button class="step" data-act="count" data-week="${w}" data-id="${g.id}" data-n="-1" aria-label="Remove one ${g.label}" ${n ? '' : 'disabled'}>−</button>
      <button class="step" data-act="count" data-week="${w}" data-id="${g.id}" data-n="1" aria-label="Add one ${g.label}">+</button>
    </div>`;
  }).join('');
}

function todayView() {
  const d = view.day;
  const tasks = tasksFor(d);
  const rec = state.days[d] || { done: {}, notes: {} };
  const mins = minutesDone(rec);
  const prev = state.days[addDays(d, -1)]?.log;
  const exam = state.settings.examDate;
  const left = exam ? daysBetween(today, exam) : null;
  const label = d === today ? 'Today' : fmt(d, { weekday: 'long' });

  const blocks = BLOCKS.map((b) => {
    const done = !!rec.done[b.id];
    let extra;
    if (b.id === 'errorlog') {
      const log = rec.log || {};
      extra = `<details ${log.mistake || log.fix || log.action ? 'open' : ''}><summary>Write the log</summary>
        <label>Mistake<textarea rows="2" data-log="mistake">${esc(log.mistake)}</textarea></label>
        <label>Correction<textarea rows="2" data-log="fix">${esc(log.fix)}</textarea></label>
        <label>Tomorrow’s action<textarea rows="2" data-log="action">${esc(log.action)}</textarea></label></details>`;
    } else {
      const note = rec.notes[b.id] || '';
      extra = `<details ${note ? 'open' : ''}><summary>${note ? 'Note' : 'Add note'}</summary>
        <p class="how">${b.how}</p>
        <textarea rows="2" data-note="${b.id}" aria-label="${b.name} note">${esc(note)}</textarea></details>`;
    }
    return `<section class="card block ${done ? 'done' : ''}">
      <button class="tick" data-act="tick" data-id="${b.id}" aria-pressed="${done}" aria-label="${b.name} done">✓</button>
      <div class="body">
        <p class="meta">${b.time} · ${b.mins} min</p>
        <h2>${b.name}</h2>
        <p>${b.id === 'errorlog' ? b.how : tasks[b.id]}</p>
        ${extra}
      </div>
    </section>`;
  }).join('');

  return `${navigator_(label, `${fmt(d, { day: 'numeric', month: 'long' })} · ${tasks.focus}`, 'day-prev', 'day-next')}
    ${d !== today ? '<button class="link" data-act="day-today">Back to today</button>' : ''}
    <section class="card summary">
      <div class="row"><b>${blocksDone(rec)} of ${BLOCKS.length} done</b><span>${mins} of 180 min</span></div>
      <div class="bar"><i style="width:${(mins / 180) * 100}%"></i></div>
      <p class="meta">Streak: ${streak(state.days, today)} ${streak(state.days, today) === 1 ? 'day' : 'days'}${left !== null && left >= 0 ? ` · ${left} days to exam` : ''}</p>
    </section>
    ${prev?.action ? `<section class="card yesterday"><p class="meta">From the day before</p><p>${esc(prev.action)}</p></section>` : ''}
    ${blocks}
    <h3>This week’s minimums</h3>
    <section class="card">${weekMinimums(weekStart(d))}</section>`;
}

function latestScore(type, from, to) {
  return state.scores.filter((s) => s.type === type && s.date >= from && s.date <= to)
    .sort((a, b) => a.date.localeCompare(b.date)).pop();
}
const scoreText = (s) => (BANDS[s.type] ? `${s.value}/40 · ≈ band ${toBand(s.type, s.value)}` : `band ${s.value}`);

function weekData(w) {
  const dates = [...Array(7)].map((_, i) => addDays(w, i));
  return { dates, mins: dates.reduce((n, d) => n + minutesDone(state.days[d]), 0) };
}

function weekView() {
  const w = view.week;
  const { dates, mins } = weekData(w);
  const wk = state.weeks[w] || { checks: {}, priorities: ['', '', ''] };
  const rows = dates.map((d) => {
    const rec = state.days[d];
    const dots = BLOCKS.map((b) => `<i class="${rec?.done?.[b.id] ? 'on' : ''}" title="${b.name}"></i>`).join('');
    return `<button class="dayrow ${d === today ? 'now' : ''}" data-act="open-day" data-date="${d}">
      <span>${fmt(d, { weekday: 'short', day: 'numeric' })}</span>
      <span class="focus">${d < PLAN_START ? 'Before the plan' : tasksFor(d).focus}</span>
      <span class="dots" aria-label="${blocksDone(rec)} of 5 done">${dots}</span></button>`;
  }).join('');
  const results = SCORE_TYPES.map((t) => {
    const s = latestScore(t.id, w, dates[6]);
    return `<div class="row line"><span>${t.label}</span><b>${s ? scoreText(s) : '—'}</b></div>`;
  }).join('');

  return `${navigator_(`Week ${weekNumber(w)}`, `${fmt(w, { day: 'numeric', month: 'short' })} – ${fmt(dates[6], { day: 'numeric', month: 'short' })}`, 'week-prev', 'week-next')}
    <section class="card summary"><div class="row"><b>${hours(mins)} studied</b><span class="meta">${dates.filter((d) => blocksDone(state.days[d])).length} of 7 days</span></div></section>
    <section class="card list">${rows}</section>
    <h3>Weekly minimums</h3>
    <section class="card">${weekMinimums(w)}
      ${WEEKLY_CHECKS.map((c) => `<label class="check"><input type="checkbox" data-check="${c.id}" ${wk.checks[c.id] ? 'checked' : ''}> ${c.label}</label>`).join('')}
    </section>
    <h3>Sunday results</h3>
    <section class="card">${results}<button class="wide" data-act="go-scores">Add a score</button></section>
    <h3>Three priorities for next week</h3>
    <section class="card">${[0, 1, 2].map((i) => `<input type="text" data-priority="${i}" value="${esc(wk.priorities[i])}" placeholder="Priority ${i + 1}" aria-label="Priority ${i + 1}">`).join('')}</section>
    <button class="wide primary" data-act="share">Share this week’s summary</button>`;
}

function monthView() {
  const m = view.month;
  const first = `${m}-01`;
  const [y, mo] = m.split('-').map(Number);
  const count = new Date(y, mo, 0).getDate();
  const dates = [...Array(count)].map((_, i) => `${m}-${pad(i + 1)}`);
  const lead = (parse(first).getDay() + 6) % 7;
  const mins = dates.reduce((n, d) => n + minutesDone(state.days[d]), 0);
  const active = dates.filter((d) => blocksDone(state.days[d])).length;
  const full = dates.filter((d) => blocksDone(state.days[d]) === BLOCKS.length).length;
  const planned = dates.filter((d) => d >= PLAN_START && d <= today).length;
  const cells = dates.map((d) => {
    const n = blocksDone(state.days[d]);
    return `<button class="cell l${n} ${d === today ? 'now' : ''}" data-act="open-day" data-date="${d}" aria-label="${fmt(d, { day: 'numeric', month: 'long' })}, ${n} of 5 done">${Number(d.slice(8))}</button>`;
  }).join('');
  const road = ROADMAP[m];

  return `${navigator_(fmt(first, { month: 'long', year: 'numeric' }), road ? road.title : 'Outside the plan', 'month-prev', 'month-next')}
    <section class="stats">
      <div class="card"><b>${hours(mins)}</b><span>studied</span></div>
      <div class="card"><b>${active}/${planned}</b><span>days active</span></div>
      <div class="card"><b>${full}</b><span>full days</span></div>
      <div class="card"><b>${streak(state.days, today)}</b><span>day streak</span></div>
    </section>
    <section class="card">
      <div class="grid head">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x) => `<span>${x}</span>`).join('')}</div>
      <div class="grid">${'<span></span>'.repeat(lead)}${cells}</div>
      <p class="meta">Darker means more blocks done. Tap a day to open it.</p>
    </section>
    ${road ? `<h3>This month</h3><section class="card"><p>${road.focus}</p><ul>${road.todo.map((t) => `<li>${t}</li>`).join('')}</ul></section>` : ''}`;
}

// Single-series band chart with the final target as a dashed line.
function chart(type, items) {
  const W = 340, H = 190, L = 26, R = 12, T = 16, B = 24;
  const bands = items.map((s) => toBand(s.type, s.value));
  const min = Math.floor(Math.min(5, ...bands));
  const x = (i) => (items.length === 1 ? (L + W - R) / 2 : L + 8 + (i * (W - L - R - 16)) / (items.length - 1));
  const y = (v) => T + ((9 - v) / (9 - min)) * (H - T - B);
  let grid = '';
  for (let v = min; v <= 9; v += 1) grid += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="gridline"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
  const pts = bands.map((v, i) => `${x(i)},${y(v)}`).join(' ');
  const dots = items.map((s, i) => `<g data-act="point" data-tip="${fmt(s.date, { day: 'numeric', month: 'short' })}: ${scoreText(s)}">
    <circle cx="${x(i)}" cy="${y(bands[i])}" r="14" fill="transparent"/><circle cx="${x(i)}" cy="${y(bands[i])}" r="5" class="dot"/></g>`).join('');
  const ends = items.length
    ? `<text x="${x(0)}" y="${H - 6}" text-anchor="${items.length === 1 ? 'middle' : 'start'}">${fmt(items[0].date, { day: 'numeric', month: 'short' })}</text>`
      + (items.length > 1 ? `<text x="${x(items.length - 1)}" y="${H - 6}" text-anchor="end">${fmt(items[items.length - 1].date, { day: 'numeric', month: 'short' })}</text>` : '')
    : `<text x="${W / 2}" y="${H / 2}" text-anchor="middle">No scores yet</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${type.label} band over time, target ${type.target}">
    ${grid}<line x1="${L}" x2="${W - R}" y1="${y(type.target)}" y2="${y(type.target)}" class="target"/>
    <text x="${W - R}" y="${y(type.target) - 4}" text-anchor="end">Target ${type.target}</text>
    <polyline points="${pts}" class="series"/>${dots}${ends}</svg>`;
}

function scoresView() {
  const type = SCORE_TYPES.find((t) => t.id === view.skill);
  const items = state.scores.filter((s) => s.type === type.id).sort((a, b) => a.date.localeCompare(b.date));
  const input = type.raw
    ? '<input name="value" type="number" inputmode="numeric" min="0" max="40" step="1" placeholder="Correct out of 40" required aria-label="Correct out of 40">'
    : `<select name="value" required aria-label="Estimated band"><option value="">Estimated band</option>${[...Array(11)].map((_, i) => 9 - i / 2).map((v) => `<option>${v}</option>`).join('')}</select>`;
  const list = items.slice().reverse().map((s) => `<div class="row line">
      <span>${fmt(s.date, { day: 'numeric', month: 'short' })}<br><small>${esc(s.notes)}</small></span>
      <b>${scoreText(s)}</b>
      <button class="step" data-act="del-score" data-id="${s.id}" aria-label="Delete score">✕</button></div>`).join('');

  return `<h1 class="title">Scores</h1>
    <div class="chips">${SCORE_TYPES.map((t) => `<button class="${t.id === type.id ? 'on' : ''}" data-act="skill" data-id="${t.id}">${t.label}</button>`).join('')}</div>
    <section class="card">${chart(type, items)}
      <p class="meta" id="tip">Aim: ${type.jan} by end of January, ${type.feb} by end of February, ${type.target} in the exam.${type.raw ? ' Bands from raw scores are approximate.' : ''}</p>
    </section>
    <form class="card" id="scoreform">
      <input name="date" type="date" value="${today}" required aria-label="Date">
      ${input}
      <textarea name="notes" rows="2" placeholder="Mistakes, traps, repeated errors" aria-label="Notes"></textarea>
      <button class="wide primary" type="submit">Save ${type.label} score</button>
    </form>
    ${list ? `<h3>History</h3><section class="card">${list}</section>` : ''}`;
}

function settingsView() {
  return `<h1 class="title">Settings</h1>
    <h3>Exam date</h3>
    <section class="card"><input type="date" id="exam" value="${esc(state.settings.examDate)}" aria-label="Exam date"><p class="meta">Shows a countdown on Today.</p></section>
    <h3>Calendar reminders</h3>
    <section class="card">
      <label>Study starts at<input type="time" id="remtime" value="06:00"></label>
      <button class="wide primary" data-act="ics">Create calendar reminders</button>
      <p class="meta">Adds a daily study reminder and a Sunday review until ${fmt(state.settings.examDate || DEFAULT_PLAN_END, { day: 'numeric', month: 'long' })}. Choose “Add All” when iPhone asks. If nothing opens, use <a href="reminders.ics" target="_blank">the 6:00 version</a>.</p>
    </section>
    <h3>Backup</h3>
    <section class="card">
      <button class="wide" data-act="export">Save a backup file</button>
      <label class="wide filebtn">Restore from backup<input type="file" id="restore" accept=".json,application/json" hidden></label>
      <p class="meta">Your progress is stored only on this phone. Save a backup every Sunday.</p>
    </section>`;
}

const VIEWS = { today: todayView, week: weekView, month: monthView, scores: scoresView, settings: settingsView };

function render() {
  $('#app').innerHTML = VIEWS[view.tab]();
  document.querySelectorAll('nav.tabs button').forEach((b) => b.setAttribute('aria-current', String(b.dataset.tab === view.tab)));
}

async function shareFile(name, text, mime) {
  const file = new File([text], name, { type: mime });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); } catch (e) { if (e.name !== 'AbortError') download(file); }
  } else download(file);
}
function download(file) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

function summaryText() {
  const w = view.week;
  const { dates, mins } = weekData(w);
  const wk = state.weeks[w] || { counts: {}, priorities: [] };
  const lines = [`IELTS week ${weekNumber(w)} (from ${fmt(w, { day: 'numeric', month: 'short' })})`, `Studied ${hours(mins)} on ${dates.filter((d) => blocksDone(state.days[d])).length} days`];
  WEEKLY_GOALS.forEach((g) => lines.push(`${g.label}: ${wk.counts[g.id] || 0}/${g.goal}`));
  SCORE_TYPES.forEach((t) => { const s = latestScore(t.id, w, dates[6]); if (s) lines.push(`${t.label}: ${scoreText(s)}`); });
  const pr = (wk.priorities || []).filter(Boolean);
  if (pr.length) lines.push(`Next week: ${pr.join('; ')}`);
  return lines.join('\n');
}

const shiftMonth = (m, n) => { const d = parse(`${m}-01`); d.setMonth(d.getMonth() + n); return iso(d).slice(0, 7); };

const actions = {
  'day-prev': () => { view.day = addDays(view.day, -1); if (view.day < PLAN_START) view.day = PLAN_START; },
  'day-next': () => { view.day = addDays(view.day, 1); },
  'day-today': () => { view.day = today < PLAN_START ? PLAN_START : today; },
  'week-prev': () => { view.week = addDays(view.week, -7); },
  'week-next': () => { view.week = addDays(view.week, 7); },
  'month-prev': () => { view.month = shiftMonth(view.month, -1); },
  'month-next': () => { view.month = shiftMonth(view.month, 1); },
  'open-day': (el) => { if (el.dataset.date >= PLAN_START) { view.day = el.dataset.date; view.tab = 'today'; window.scrollTo(0, 0); } },
  'go-scores': () => { view.tab = 'scores'; window.scrollTo(0, 0); },
  tick: (el) => { const r = day(view.day); r.done[el.dataset.id] = !r.done[el.dataset.id]; save(); },
  count: (el) => {
    const { week: w, id, n } = el.dataset;
    const c = week(w).counts;
    c[id] = Math.max(0, (c[id] || 0) + Number(n));
    save();
  },
  skill: (el) => { view.skill = el.dataset.id; },
  'del-score': (el) => {
    if (!confirm('Delete this score?')) return;
    state.scores = state.scores.filter((s) => s.id !== el.dataset.id);
    save();
  },
};

// These do not redraw the screen.
const quiet = {
  point: (el) => { $('#tip').textContent = el.dataset.tip; },
  share: async () => {
    const text = summaryText();
    try {
      if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); toast('Summary copied'); }
    } catch (e) { if (e.name !== 'AbortError') toast('Could not share the summary'); }
  },
  export: () => shareFile(`ielts-backup-${today}.json`, JSON.stringify(state, null, 2), 'application/json'),
  ics: () => shareFile('ielts-reminders.ics', buildCalendar($('#remtime').value || '06:00', today, state.settings.examDate || DEFAULT_PLAN_END), 'text/calendar'),
};

document.addEventListener('click', (e) => {
  const tab = e.target.closest('[data-tab]');
  if (tab) { view.tab = tab.dataset.tab; render(); window.scrollTo(0, 0); return; }
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const { act } = el.dataset;
  if (quiet[act]) quiet[act](el);
  else if (actions[act]) { actions[act](el); render(); }
});

// Text is saved while typing, without redrawing, so the keyboard stays up.
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.dataset.note) day(view.day).notes[t.dataset.note] = t.value;
  else if (t.dataset.log) (day(view.day).log ||= {})[t.dataset.log] = t.value;
  else if (t.dataset.priority) week(view.week).priorities[t.dataset.priority] = t.value;
  else return;
  save();
});

document.addEventListener('change', async (e) => {
  const t = e.target;
  if (t.dataset.check) { week(view.week).checks[t.dataset.check] = t.checked; save(); }
  if (t.id === 'exam') { state.settings.examDate = t.value; save(); render(); }
  if (t.id === 'restore' && t.files[0]) {
    try {
      const data = JSON.parse(await t.files[0].text());
      if (!data.days || !data.weeks || !Array.isArray(data.scores)) throw new Error('not a backup');
      if (!confirm('Replace what is on this phone with the backup?')) return;
      state = { ...emptyState(), ...data };
      save(); render(); toast('Backup restored');
    } catch { toast('That file is not a tracker backup'); }
  }
});

document.addEventListener('submit', (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  state.scores.push({ id: String(Date.now()), type: view.skill, date: f.get('date'), value: Number(f.get('value')), notes: f.get('notes').trim() });
  save(); render(); toast('Score saved');
});

// Move to the new day if the app was left open overnight.
document.addEventListener('visibilitychange', () => {
  const now = iso(new Date());
  if (document.visibilityState === 'visible' && now !== today) {
    today = now;
    view.day = now; view.week = weekStart(now); view.month = now.slice(0, 7);
    render();
  }
});

render();
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
