// The BA Economics teaching matrix 2026-27: which subject needs which, and what a failed subject does to the plan.
// Pure functions, tested in test/matrix.test.js. A subject is known by its name.
export const MAX_ECTS = 40; // most ECTS in one semester; an estimate (35 to 40) until the exact rule is known
export const NORMAL_ECTS = 30;

// semester, kind (O compulsory, E elective, F free credit), then "name | ECTS if not 5 : needs; needs"
const TABLE = [
  [1, 'O', ['Calculus 1', 'Computer Literacy', 'English 1', 'Principles of Microeconomics', 'Probability Theory']],
  [1, 'F', ['Mathematical Logic', 'Topics in Economics']],
  [2, 'O', ['Calculus 2: Calculus 1', 'English 2: English 1', 'Principles of Accounting', 'Principles of Macroeconomics', 'Statistics for Economists: Calculus 1; Probability Theory']],
  [2, 'F', ['Business and Governance in the Digital Era', 'Transparency, Accountability and Public Participation']],
  [3, 'O', ['Econometrics 1: Statistics for Economists', 'Economic History', 'Macroeconomics 1: Principles of Macroeconomics', 'Mathematics for Economists 1: Calculus 2', 'Microeconomics 1: Principles of Microeconomics']],
  [3, 'F', ['Financial Accounting: Principles of Accounting', 'Political Science']],
  [4, 'O', ['Econometrics 2: Econometrics 1', 'Ethics in Economics: Principles of Microeconomics; Principles of Macroeconomics', 'Macroeconomics 2: Macroeconomics 1', 'Mathematics for Economists 2: Mathematics for Economists 1', 'Microeconomics 2: Microeconomics 1']],
  [4, 'F', ['Financial Markets: Microeconomics 1', 'Introduction to Quantitative Methods']],
  [5, 'O', ['Econometrics 3: Econometrics 2', 'Game Theory: Microeconomics 2', 'Labour Economics: Microeconomics 2', 'Money and Banking: Macroeconomics 2', 'Political Economy: Mathematics for Economists 1; Microeconomics 1']],
  [5, 'E', ['Circular Economy: Microeconomics 1', 'Corporate Finance 1: Principles of Accounting; Mathematics for Economists 1', 'Energy Economics: Microeconomics 1; Macroeconomics 2', 'Law and Economics: Principles of Microeconomics; Calculus 1', 'Machine Learning 1: Statistics for Economists']],
  [6, 'O', ['Academic Writing: English 2', 'Development Economics: Microeconomics 2', 'Economic Growth: Macroeconomics 2; Microeconomics 1; Mathematics for Economists 2', 'History of Economic Thought: Microeconomics 2; Macroeconomics 2', 'Industrial Organization and Competitive Strategy: Microeconomics 2; Game Theory']],
  [6, 'E', ['Corporate Finance 2: Corporate Finance 1', 'Machine Learning 2: Machine Learning 1', 'Money, Markets, Trade, and Development', 'Public Economics: Microeconomics 1; Econometrics 2; Mathematics for Economists 1']],
  [7, 'O', ['Comparative Economic Systems: Microeconomics 2; Macroeconomics 2', 'International Trade: Microeconomics 2; Macroeconomics 2']],
  [7, 'E', ['Economic Research and Communication: Academic Writing', 'Environmental Economics: Microeconomics 1; Econometrics 1', 'Ethics and Finance: Microeconomics 1; Macroeconomics 1; Econometrics 1', 'Gender Economics: Microeconomics 1; Econometrics 2']],
  [8, 'O', ['Professional Internship | 10: Microeconomics 2; Macroeconomics 2', 'Research/Applied Project | 15: Academic Writing; Microeconomics 2; Macroeconomics 2']],
  [8, 'E', ['Behavioral Economics: Microeconomics 1; Calculus 1']],
];
export const COURSES = TABLE.flatMap(([sem, kind, rows]) => rows.map((row) => {
  const [head, needs = ''] = row.split(': '), [name, ects = 5] = head.split(' | ');
  return { name, sem, kind, ects: +ects, needs: needs ? needs.split('; ') : [] };
}));
const BY = new Map(COURSES.map((c) => [c.name, c]));
export const course = (name) => BY.get(name);

// Everything to pass before this subject, and everything that waits for it, however far away.
export function needsOf(name, out = new Set()) { for (const p of BY.get(name).needs) if (!out.has(p)) { out.add(p); needsOf(p, out); } return out; }
export function blockedBy(name) { return new Set(COURSES.filter((c) => needsOf(c.name).has(name)).map((c) => c.name)); }

// When each subject is taken after failing some. A subject runs once a year, so a retake waits two semesters, and so does
// everything that needs it. Compulsory subjects share the semester's limit; the ones that hold up the most go first.
// Everything else is taken on time. `now` is the student's semester: nothing is retaken before it.
export function plan({ failed = [], now = 1, limit = MAX_ECTS } = {}) {
  const fail = new Set(failed), at = {}, load = {};
  const from = (c) => { if (!fail.has(c.name)) return c.sem; let s = c.sem + 2; while (s < now) s += 2; return s; };
  const weight = new Map(COURSES.map((c) => [c.name, [...blockedBy(c.name)].filter((n) => BY.get(n).kind === 'O').length]));
  const left = new Set(COURSES);
  for (let s = 1; left.size && s <= 40; s++) {
    const can = [...left].filter((c) => c.sem % 2 === s % 2 && from(c) <= s && c.needs.every((p) => at[p] < s))
      .sort((a, b) => (a.kind === 'O' ? 0 : 1) - (b.kind === 'O' ? 0 : 1) || weight.get(b.name) - weight.get(a.name) || a.sem - b.sem);
    for (const c of can) {
      if (c.kind === 'O') { if ((load[s] || 0) + c.ects > limit) continue; load[s] = (load[s] || 0) + c.ects; }
      at[c.name] = s; left.delete(c);
    }
  }
  const moved = COURSES.filter((c) => at[c.name] > c.sem).map((c) => c.name);
  const end = Math.max(...COURSES.filter((c) => c.kind === 'O').map((c) => at[c.name]));
  const heavy = Object.keys(load).map(Number).filter((s) => load[s] > NORMAL_ECTS);
  return { at, load, moved, end, year: Math.ceil(end / 2), heavy };
}

// The semester a BA class is in: the class of 2029 is in its 2nd year in 2026-27. Autumn runs to the end of January. Null for a master's class.
export function semesterOf(cohort, date) {
  const m = /^BA.*?(20\d\d)/i.exec(cohort || ''); if (!m) return null;
  const y = +date.slice(0, 4), mo = +date.slice(5, 7), start = mo >= 9 ? y : y - 1, year = 4 - (+m[1] - (start + 1));
  return Math.max(1, Math.min(8, year * 2 - (mo >= 9 || mo === 1 ? 1 : 0)));
}

// Half-years counted from year 0, so a chosen semester can move on with the calendar. Autumn runs to the end of January.
export function termOf(date) { const y = +date.slice(0, 4), m = +date.slice(5, 7); return m >= 9 ? y * 2 : m === 1 ? (y - 1) * 2 : (y - 1) * 2 + 1; }

// Adding a failed subject: whatever needs it was never taken, so it cannot be a failed one too.
export const addFailed = (failed, name) => [...failed.filter((n) => n !== name && !blockedBy(name).has(n)), name];

// Subjects matching what was typed: every word starts a word of the name ("macro 1"), or the letters are its initials ("ml").
export function findSubjects(list, text) {
  const words = text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean); if (!words.length) return list;
  return list.filter((c) => { const own = c.name.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean); return words.every((w) => own.some((o) => o.startsWith(w))) || own.map((o) => o[0]).join('').startsWith(words.join('')); });
}
