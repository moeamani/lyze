import {
  thesisSurvey,
  thesisGuide,
  walkthroughForm,
  type ThesisRole,
} from "./thesis";
import { allQuestions, type FormDoc, type Question } from "./forms/schema";
import { createQuestion } from "./forms/questions";
import type { Answers } from "./forms/answers";

export const SYNTHETIC_TITLE = "SYNTHETIC — Amani thesis demonstration";
export const SYNTHETIC_NOTICE =
  "SYNTHETIC DEMONSTRATION DATA. These are simulated records, answers, consent choices, interview examples, observations and dates, not recovered participant data. Only sample sizes and selected marginal statistics are based on thesis Tables 4.1 and 4.4. Correlations, reliability, regression results and individual histories are not reproduced. TTQ omitted.";
export const TARGETS = {
  teacher: {
    n: 172,
    female: 104,
    university: 88,
    willing: 56,
    age: [36.8, 8.2, 23, 55],
    semesters: [6.8, 2.7, 0, 30],
    experience: [9.6, 6.2, 0, 35],
    frequency: [3.32, 0.65, 1, 5],
    literacy: [3.3, 0.9, 1, 5],
    domains: [
      [2.96, 0.89],
      [2.85, 0.89],
      [3, 0.89],
      [2.88, 0.86],
      [2.89, 0.89],
    ],
    load: [5.61, 1.61],
  },
  learner: {
    n: 253,
    female: 136,
    university: 152,
    willing: 95,
    age: [25.5, 7.9, 18, 48],
    semesters: [4.2, 1.9, 0, 30],
    experience: [0, 0, 0, 0],
    frequency: [3.34, 0.68, 1, 5],
    literacy: [3.3, 0.89, 1, 5],
    domains: [
      [3.03, 0.88],
      [2.96, 0.9],
      [3, 0.82],
      [2.98, 0.8],
      [2.92, 0.85],
    ],
    load: [5.53, 1.62],
  },
} as const;

function random(seed: number) {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));
function normal(r: () => number) {
  return (
    Math.sqrt(-2 * Math.log(Math.max(r(), 1e-12))) * Math.cos(2 * Math.PI * r())
  );
}
export function moments(values: number[]) {
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return {
    mean,
    sd: Math.sqrt(
      values.reduce((s, x) => s + (x - mean) ** 2, 0) / (values.length - 1),
    ),
  };
}

/** Seeded simulation, calibrated only to marginal mean/SD. No original responses are inferred. */
function scale(
  n: number,
  k: number,
  mean: number,
  sd: number,
  lo: number,
  hi: number,
  r: () => number,
  shared?: number[],
) {
  const rows = Array.from({ length: n }, (_, i) => {
    const z = shared ? 0.55 * shared[i]! + 0.835 * normal(r) : normal(r);
    return Array.from({ length: k }, () =>
      Math.round(
        clamp(mean + sd * z + normal(r) * (k > 1 ? sd * 0.65 : 0), lo, hi),
      ),
    );
  });
  const wanted = Math.round(mean * n * k);
  let total = rows.flat().reduce((s, x) => s + x, 0);
  for (let tries = 0; total !== wanted && tries < n * k * 200; tries++) {
    const i = Math.floor(r() * n),
      j = Math.floor(r() * k),
      step = total < wanted ? 1 : -1;
    if (rows[i]![j]! + step >= lo && rows[i]![j]! + step <= hi) {
      rows[i]![j]! += step;
      total += step;
    }
  }
  const sums = rows.map((a) => a.reduce((s, x) => s + x, 0));
  let squares = sums.reduce((s, x) => s + x * x, 0);
  const goal = (n - 1) * sd * sd * k * k + (total * total) / n;
  for (let tries = 0; tries < 20000; tries++) {
    const a = Math.floor(r() * n),
      b = Math.floor(r() * n),
      j = Math.floor(r() * k),
      l = Math.floor(r() * k);
    if (a === b || rows[a]![j]! >= hi || rows[b]![l]! <= lo) continue;
    const change = 2 * (sums[a]! - sums[b]!) + 2;
    if (Math.abs(squares + change - goal) < Math.abs(squares - goal)) {
      rows[a]![j]!++;
      rows[b]![l]!--;
      sums[a]!++;
      sums[b]!--;
      squares += change;
    }
  }
  return rows;
}
function selected(n: number, count: number, r: () => number) {
  const indices = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [indices[i], indices[j]] = [indices[j]!, indices[i]!];
  }
  return new Set(indices.slice(0, count));
}
export function simulationWindow(asOf: Date) {
  const end = new Date(
    Date.UTC(asOf.getUTCFullYear(), asOf.getUTCMonth(), asOf.getUTCDate()),
  );
  const start = new Date(end);
  start.setUTCMonth(start.getUTCMonth() - 3);
  return { start, end };
}
export function simulationForm(
  role: ThesisRole,
  kind: "survey" | "walkthrough",
) {
  const doc = kind === "survey" ? thesisSurvey(role) : walkthroughForm(role);
  doc.title = `SYNTHETIC — ${doc.title}`;
  doc.description = SYNTHETIC_NOTICE;
  doc.pages[0]!.description = SYNTHETIC_NOTICE;
  const fields = [
    ["data_origin", "Data origin"],
    ["simulation_record_id", "Simulation record ID"],
    ["simulated_at", "Simulated timestamp (not an actual collection date)"],
  ];
  doc.pages[0]!.questions.unshift(
    ...fields.map(([id, title]) => ({
      ...createQuestion("short_text"),
      id: id!,
      title: title!,
      required: true,
    })),
  );
  return doc;
}
export function simulationProvenance(code: string, at: Date): Answers {
  return {
    data_origin: "SYNTHETIC — NOT COLLECTED FROM A PARTICIPANT",
    simulation_record_id: code,
    simulated_at: at.toISOString(),
  };
}
function choice(q: Question, index: number) {
  return q.type === "single_choice" || q.type === "dropdown"
    ? { choice: q.config.options[index]!.id }
    : undefined;
}

export function syntheticSurveyRows(
  role: ThesisRole,
  doc: FormDoc,
  asOf: Date,
) {
  const t = TARGETS[role],
    r = random(role === "teacher" ? 2026122501 : 2026122502),
    n = t.n;
  const shared = Array.from({ length: n }, () => normal(r));
  const domains = t.domains.map(([mean, sd]) =>
    scale(n, 4, mean, sd, 1, 5, r, shared),
  );
  const loads = scale(
    n,
    6,
    t.load[0],
    t.load[1],
    0,
    10,
    r,
    shared.map((z) => -z),
  );
  const numeric = (p: readonly number[]) =>
    scale(n, 1, p[0]!, p[1]!, p[2]!, p[3]!, r).map((a) => a[0]!);
  const ages = numeric(t.age),
    semesters = numeric(t.semesters),
    frequency = numeric(t.frequency),
    literacy = numeric(t.literacy),
    experience = role === "teacher" ? numeric(t.experience) : [];
  const female = selected(n, t.female, r),
    university = selected(n, t.university, r),
    willing = selected(n, t.willing, r);
  const { start, end } = simulationWindow(asOf),
    questions = allQuestions(doc);
  const rows = Array.from({ length: n }, (_, i) => {
    const code = `SYN-${role === "teacher" ? "T" : "L"}-${String(i + 1).padStart(3, "0")}`;
    const at = new Date(
      start.getTime() +
        Math.floor(((i + 1) / (n + 1)) * (end.getTime() - start.getTime())),
    );
    const values: Answers = simulationProvenance(code, at);
    for (const q of questions) {
      if (q.id in values) continue;
      if (q.id === "consent")
        values[q.id] = true; // Simulated consent, never a real signature.
      else if (q.id === "AC") values[q.id] = 4;
      else if (/^(NC|VO|FV|CO|UC)[1-4]$/.test(q.id)) {
        const domain = ["NC", "VO", "FV", "CO", "UC"].indexOf(q.id.slice(0, 2)),
          column = Number(q.id.at(-1)) - 1;
        const score = domains[domain]![i]![column]!;
        values[q.id] = q.id === "VO4" || q.id === "UC4" ? 6 - score : score;
      } else if (/^CL[1-6]$/.test(q.id))
        values[q.id] = loads[i]![Number(q.id.slice(2)) - 1]!;
      else if (q.title === "Gender")
        values[q.id] = choice(q, female.has(i) ? 0 : 1);
      else if (q.title === "Age (years)") values[q.id] = ages[i];
      else if (q.title === "Where do you teach or study?")
        values[q.id] = choice(q, university.has(i) ? 0 : 1);
      else if (q.title === "Years of English teaching experience")
        values[q.id] = Math.min(experience[i]!, ages[i]! - 18);
      else if (q.title === "Current program and level")
        values[q.id] = [
          "Synthetic EFL program — intermediate",
          "Synthetic EFL program — upper-intermediate",
          "Synthetic EFL program — advanced",
        ][i % 3];
      else if (q.title === "Name of the LMS you use most often")
        values[q.id] =
          "Synthetic LMS (platform not reported at individual level)";
      else if (q.title === "For how many semesters have you used this LMS?")
        values[q.id] = semesters[i];
      else if (q.title === "How often do you use it?")
        values[q.id] = choice(q, frequency[i]! - 1);
      else if (
        q.title.startsWith("How would you rate your own digital literacy")
      )
        values[q.id] = choice(q, literacy[i]! - 1);
      else if (q.type === "yes_no") values[q.id] = willing.has(i);
      else throw new Error(`Unmapped synthetic field: ${q.title}`);
    }
    return { code, at, values };
  });
  const report = Object.fromEntries(
    ["NC", "VO", "FV", "CO", "UC"].map((code, i) => [
      code,
      {
        targetMean: t.domains[i]![0],
        targetSD: t.domains[i]![1],
        ...moments(domains[i]!.map((a) => a.reduce((s, x) => s + x, 0) / 4)),
      },
    ]),
  );
  return {
    rows,
    report: {
      role,
      n,
      female: t.female,
      university: t.university,
      interviewWilling: t.willing,
      domains: report,
      ldqqTotal: {
        targetMean: role === "teacher" ? 2.91 : 2.98,
        targetSD: role === "teacher" ? 0.58 : 0.53,
        ...moments(
          rows.map(
            (row) =>
              ["NC", "VO", "FV", "CO", "UC"]
                .flatMap((code) =>
                  [1, 2, 3, 4].map((i) => {
                    const id = `${code}${i}`,
                      v = row.values[id] as number;
                    return id === "VO4" || id === "UC4" ? 6 - v : v;
                  }),
                )
                .reduce((a, b) => a + b, 0) / 20,
          ),
        ),
      },
      age: { targetMean: t.age[0], targetSD: t.age[1], ...moments(ages) },
      semesters: {
        targetMean: t.semesters[0],
        targetSD: t.semesters[1],
        ...moments(semesters),
      },
      cognitiveLoad: {
        targetMean: t.load[0],
        targetSD: t.load[1],
        ...moments(loads.map((a) => a.reduce((s, x) => s + x, 0) / 6)),
      },
      limitation:
        "Marginal statistics only. Not a reconstruction; no guarantee of matching total LDQQ variance, correlations, reliability, or inferential results. Background gender categories beyond the reported female count, LMS platform, individual dates and all interview and observation content are simulation assumptions.",
    },
  };
}

const ILLUSTRATIONS = [
  "I use the LMS to find course materials and keep track of weekly work.",
  "A task felt stressful when the system gave no clear confirmation. This is an invented scenario.",
  "Clearly labeled menus make the routine tasks easier to locate.",
  "Crowded pages and changing course layouts make me search in several places.",
  "I check the submission list or confirmation message to see whether the task worked.",
  "I worry about changing something without an undo option, so I check it again.",
  "Using the system while other people are watching can add pressure.",
  "I retrace the steps, read the instructions, or ask someone for help.",
  "An alternative tool sometimes seems easier when the LMS gives unclear feedback.",
  "I would improve confirmation messages, navigation, and the ability to correct mistakes.",
  "Clear system feedback would help me feel more confident about finishing a task.",
];
export function syntheticInterview(role: ThesisRole, index: number) {
  const guide = thesisGuide(role);
  return guide.sections[0]!.questions.flatMap((q, i) => [
    { speaker: "S1", text: `[SYNTHETIC INTERVIEW PROMPT] ${q.text}` },
    {
      speaker: "S2",
      text: `[SYNTHETIC ILLUSTRATION ${index + 1}; NOT A PARTICIPANT QUOTE] ${role === "learner" && i === 5 ? "I look for feedback on the assignment page; unclear labels can make it difficult to find." : ILLUSTRATIONS[i]}`,
    },
  ]);
}
export function syntheticObservation(
  doc: FormDoc,
  role: ThesisRole,
  index: number,
  at: Date,
): Answers {
  const code = `SYN-${role === "teacher" ? "T" : "L"}-INT-${String(index + 1).padStart(2, "0")}`,
    values = simulationProvenance(code, at);
  let task = 0;
  for (const q of allQuestions(doc)) {
    if (q.id in values) continue;
    if (q.title === "Pseudonymous session code") values[q.id] = code;
    else if (q.title === "Task completed") {
      values[q.id] = choice(q, (index + task++) % 3);
    } else if (q.title === "Time taken (seconds)")
      values[q.id] = 60 + ((index * 29 + task * 41) % 240);
    else if (q.type === "number") values[q.id] = (index + task) % 4;
    else
      values[q.id] =
        `SYNTHETIC observation: illustrative task ${task}; invented notes and timing, not an observed usability session.`;
  }
  return values;
}
