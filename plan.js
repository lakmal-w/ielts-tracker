// Study plan and pure date/score logic. No DOM here, so it can be tested with node.
const PLAN_START = '2026-12-24';
const DEFAULT_PLAN_END = '2027-03-31';

const BLOCKS = [
  { id: 'writing',   name: 'Writing',   mins: 60, time: '6:00–7:00', how: 'Plan, write and edit for task response, organisation, vocabulary and grammar.' },
  { id: 'reading',   name: 'Reading',   mins: 45, time: '7:00–7:45', how: 'Timed practice. Find the text evidence and analyse wrong answers.' },
  { id: 'listening', name: 'Listening', mins: 40, time: '7:45–8:25', how: 'Listen first without the transcript, then check missed words and paraphrases.' },
  { id: 'speaking',  name: 'Speaking',  mins: 30, time: '8:25–8:55', how: 'Record yourself. Review fluency, pronunciation, grammar and repetition.' },
  { id: 'errorlog',  name: 'Error log', mins: 5,  time: '8:55–9:00', how: 'One mistake, its correction and tomorrow’s action.' },
];

// Indexed by Date.getDay(): 0 = Sunday.
const WEEKDAY = [
  { focus: 'Weekly assessment', writing: 'Mark one task using IELTS criteria', reading: 'Weekly assessment or review', listening: 'Score review', speaking: 'Set next week’s priorities' },
  { focus: 'Reading + opinion writing', writing: 'Task 2: opinion essay', reading: 'True / False / Not Given', listening: 'Section 1', speaking: 'Part 1' },
  { focus: 'Letter + cue card', writing: 'Task 1: formal letter', reading: 'Matching headings', listening: 'Section 2', speaking: 'Part 2' },
  { focus: 'Arguments + Part 3', writing: 'Task 2: discussion essay', reading: 'Multiple choice and inference', listening: 'Section 3', speaking: 'Part 3' },
  { focus: 'Completion + fluency', writing: 'Task 1: informal or semi-formal letter', reading: 'Matching information / completion', listening: 'Section 4', speaking: 'Pronunciation and fluency' },
  { focus: 'Timed practice', writing: 'Timed Task 1 + Task 2', reading: 'Timed Reading test or passages', listening: 'Full Listening test', speaking: 'Speaking mock' },
  { focus: 'Repair mistakes', writing: 'Rewrite your weakest paragraph or letter', reading: 'Weak question types', listening: 'Transcript analysis', speaking: 'Repeat a speaking answer' },
];

// The first week in the plan has its own tasks.
const FIRST_WEEK = {
  '2026-12-24': { focus: 'Diagnostic start', writing: 'Plan and write one Task 2 essay', reading: 'Timed passage + review', listening: 'One section + transcript check', speaking: 'Record Part 1 and one Part 2 answer' },
  '2026-12-25': { focus: 'Listening + timed practice', writing: 'Task 1 letter', reading: 'Reading passage', listening: 'Full Listening test', speaking: 'Short Speaking mock' },
  '2026-12-26': { focus: 'Repair mistakes', writing: 'Improve an essay paragraph', reading: 'Redo incorrect questions', listening: 'Replay difficult audio', speaking: 'Repeat your answers' },
  '2026-12-27': { focus: 'Weekly assessment', writing: 'Review one writing task', reading: 'Full Reading test (60 min)', listening: 'Full Listening test', speaking: 'Review one recording' },
  '2026-12-28': WEEKDAY[1],
  '2026-12-29': WEEKDAY[2],
  '2026-12-30': { ...WEEKDAY[3], focus: 'Arguments + Part 3', writing: 'Task 2 body paragraphs', reading: 'Multiple choice' },
};

const ROADMAP = {
  '2026-12': { title: 'Baseline', focus: 'Find your real starting point and start an error log.', todo: ['One full Reading and Listening test', 'One Task 1 letter', 'At least two Task 2 essays', 'One full Speaking mock', 'Three priority weaknesses per skill'] },
  '2027-01': { title: 'Build control', focus: 'Accuracy, core techniques and language control.', todo: ['Practise all Reading question types', 'Develop essays and letter tone', 'Train all Listening sections', 'Build Part 2 and Part 3 answers', 'One full mock each week'] },
  '2027-02': { title: 'Timed high-band practice', focus: 'Consistency under exam conditions.', todo: ['Full Reading in 60 minutes', 'Task 1 + Task 2 in 60 minutes', 'Full Listening tests', 'Full Speaking mocks', 'Up to two full mocks a week, reviewed carefully'] },
  '2027-03': { title: 'Final readiness', focus: 'Stabilise scores, review errors and rest.', todo: ['Full mocks early in the month', 'Lighter work in the final 2–3 days', 'Review your error log', 'Protect your sleep'] },
};

const WEEKLY_GOALS = [
  { id: 'readingTest',   label: 'Full Reading assessment', goal: 1 },
  { id: 'listeningTest', label: 'Full Listening test',     goal: 1 },
  { id: 'essays',        label: 'Task 2 essays',           goal: 2 },
  { id: 'letters',       label: 'GT letters',              goal: 2 },
  { id: 'recordings',    label: 'Speaking recordings',     goal: 3 },
];
const WEEKLY_CHECKS = [
  { id: 'vocab',    label: 'Reviewed vocabulary' },
  { id: 'mistakes', label: 'Analysed mistakes' },
];

const SCORE_TYPES = [
  { id: 'reading',   label: 'Reading',        raw: true,  target: 9,   jan: 8, feb: 8.5 },
  { id: 'listening', label: 'Listening',      raw: true,  target: 8.5, jan: 8, feb: 8 },
  { id: 'task1',     label: 'Writing Task 1', raw: false, target: 8,   jan: 7, feb: 7.5 },
  { id: 'task2',     label: 'Writing Task 2', raw: false, target: 8,   jan: 7, feb: 7.5 },
  { id: 'speaking',  label: 'Speaking',       raw: false, target: 8,   jan: 7, feb: 7.5 },
];

// Approximate raw-to-band tables. Real conversions vary between tests.
const BANDS = {
  reading: [[40, 9], [39, 8.5], [37, 8], [36, 7.5], [34, 7], [32, 6.5], [30, 6], [27, 5.5], [23, 5], [19, 4.5], [15, 4]],
  listening: [[39, 9], [37, 8.5], [35, 8], [32, 7.5], [30, 7], [26, 6.5], [23, 6], [18, 5.5], [16, 5], [13, 4.5], [10, 4]],
};

function toBand(type, value) {
  if (!BANDS[type]) return value;
  const row = BANDS[type].find(([min]) => value >= min);
  return row ? row[1] : 3.5;
}

const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
// Noon avoids daylight-saving shifts when adding days.
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);
const weekStart = (s) => addDays(s, -((parse(s).getDay() + 6) % 7)); // Monday
const weekNumber = (s) => Math.floor(daysBetween(weekStart(PLAN_START), weekStart(s)) / 7) + 1;

function tasksFor(date) {
  return FIRST_WEEK[date] || WEEKDAY[parse(date).getDay()];
}

function minutesDone(day) {
  return BLOCKS.reduce((sum, b) => sum + (day && day.done && day.done[b.id] ? b.mins : 0), 0);
}
const blocksDone = (day) => BLOCKS.filter((b) => day && day.done && day.done[b.id]).length;

// Consecutive days with at least one block done. An untouched today does not break it.
function streak(days, today) {
  let d = blocksDone(days[today]) ? today : addDays(today, -1);
  let n = 0;
  while (blocksDone(days[d])) { n += 1; d = addDays(d, -1); }
  return n;
}

if (typeof module !== 'undefined') {
  module.exports = { BLOCKS, iso, parse, addDays, daysBetween, weekStart, weekNumber, tasksFor, minutesDone, blocksDone, streak, toBand };
}
