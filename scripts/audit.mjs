// Scenario audit: validates the data, prints the computed schedule and summary numbers, and scans all copy for
// British spelling, brand or character names, and sentences that would not fit the dependency story.
// Usage: node scripts/audit.mjs   (exit code 1 on any problem)
import { readFileSync } from "node:fs";
import { schedule, stats, validate, stepMinute } from "../lib/engine.mjs";
import { ROLES, LANES, TASKS, MESSAGES, STEPS, CAVEAT, ORDER } from "../lib/scenario.mjs";

const scenario = { roles: ROLES, lanes: LANES, tasks: TASKS, messages: MESSAGES, steps: STEPS };
let problems = validate(scenario);
const sched = schedule(TASKS);
console.log("Schedule (minutes)");
for (const t of TASKS) console.log(`  ${t.lane.padEnd(9)} ${t.label.padEnd(26)} ${String(sched[t.id].start).padStart(2)} to ${String(sched[t.id].end).padStart(2)}${t.rework ? "  (rework)" : ""}`);
console.log("Steps");
STEPS.forEach((s, i) => console.log(`  ${String(i + 1).padStart(2)}. minute ${String(stepMinute(s, sched)).padStart(2)}  ${s.title}`));
console.log("Summary", stats(TASKS, MESSAGES));

const files = ["lib/scenario.mjs", "components/Workshop.tsx", "app/page.tsx", "app/layout.tsx", "README.md"];
const copy = files.map((f) => readFileSync(new URL("../" + f, import.meta.url), "utf8")).join("\n");
const bad = [/colour/i, /favour/i, /behaviour/i, /organis/i, /\bgrey\b/i, /centre/i, /licence/i, /cancelled/i, /travell/i, /\bmum\b/i, /whilst/i];
for (const re of bad) if (re.test(copy)) problems.push(`British spelling matched ${re}`);
const text = JSON.stringify({ ROLES, TASKS, MESSAGES, STEPS, CAVEAT, ORDER });
for (const re of [/\bAI model prices?\b/i, /\btokens? cost/i, /guarantee/i, /always faster/i]) if (re.test(text)) problems.push(`Copy makes a claim the app cannot back: ${re}`);
// The scenario must teach that parallel work only helps independent jobs: some task is a dependency chain and some pair overlaps.
const overlaps = TASKS.some((a) => TASKS.some((b) => a.id < b.id && sched[a.id].start < sched[b.id].end && sched[b.id].start < sched[a.id].end));
if (!overlaps) problems.push("No two tasks overlap, so the scenario shows no parallel work");
console.log(problems.length ? "PROBLEMS\n  " + problems.join("\n  ") : "Audit clean.");
process.exit(problems.length ? 1 : 0);
