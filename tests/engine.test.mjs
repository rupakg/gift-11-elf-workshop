import test from "node:test";
import assert from "node:assert/strict";
import { schedule, stats, stateAt, validate, stepMinute, firstStepIndex } from "../lib/engine.mjs";
import { ROLES, LANES, TASKS, MESSAGES, STEPS, CAVEAT, ORDER } from "../lib/scenario.mjs";

const scenario = { roles: ROLES, lanes: LANES, tasks: TASKS, messages: MESSAGES, steps: STEPS };
const t = (id, duration, after = [], extra = {}) => ({ id, lane: "planner", label: id, duration, after, ...extra });

// Hand-verified worked example 1: the real scenario, worked out on paper.
// plan 0-2; pick 2-6 and write 2-5 (both wait only for the plan); wrap 6-11 (waits for pick);
// check 11-13 (waits for write and wrap, so for wrap at 11); fix 13-14; recheck 14-15; deliver 15-17.
test("worked example 1: the scenario schedule", () => {
  const s = schedule(TASKS);
  assert.deepEqual(s.plan, { id: "plan", start: 0, end: 2 });
  assert.deepEqual([s.pick.start, s.pick.end], [2, 6]);
  assert.deepEqual([s.write.start, s.write.end], [2, 5]);
  assert.deepEqual([s.wrap.start, s.wrap.end], [6, 11]);
  assert.deepEqual([s.check.start, s.check.end], [11, 13]);
  assert.deepEqual([s.fix.start, s.fix.end], [13, 14]);
  assert.deepEqual([s.recheck.start, s.recheck.end], [14, 15]);
  assert.deepEqual([s.deliver.start, s.deliver.end], [15, 17]);
});

test("worked example 1: the summary numbers", () => {
  // One elf doing every task in a row: 2+4+3+5+2+1+1+2 = 20 minutes. The team finishes at 17. Saved 3 (the writer's 3 minutes overlap).
  // Review time: check 2 + fix 1 + recheck 1 = 4. Eight handoffs. One mistake caught.
  assert.deepEqual(stats(TASKS, MESSAGES), { totalMinutes: 17, soloMinutes: 20, savedMinutes: 3, handoffs: 8, reviewMinutes: 4, mistakesCaught: 1 });
});

test("worked example 2: two independent tasks overlap", () => {
  // plan 1; a 3 and b 5 both start at 1; a ends 4, b ends 6. Total 6; solo 1+3+5 = 9; saved 3.
  const tasks = [t("plan", 1), t("a", 3, ["plan"]), t("b", 5, ["plan"])];
  assert.equal(schedule(tasks).b.end, 6);
  const s = stats(tasks, []);
  assert.equal(s.totalMinutes, 6);
  assert.equal(s.soloMinutes, 9);
  assert.equal(s.savedMinutes, 3);
});

test("worked example 3: a chain gains nothing from extra workers", () => {
  const tasks = [t("a", 2), t("b", 2, ["a"]), t("c", 2, ["b"])];
  const s = stats(tasks, []);
  assert.equal(s.totalMinutes, 6);
  assert.equal(s.savedMinutes, 0);
});

test("worked example 4: a diamond waits for its slower branch", () => {
  // a 1 -> b 4 and c 2 -> d 1. d starts when b ends at 5. Total 6; solo 8; saved 2.
  const tasks = [t("a", 1), t("b", 4, ["a"]), t("c", 2, ["a"]), t("d", 1, ["b", "c"])];
  const sched = schedule(tasks);
  assert.equal(sched.d.start, 5);
  assert.equal(stats(tasks, []).totalMinutes, 6);
  assert.equal(stats(tasks, []).savedMinutes, 2);
});

test("schedule rejects cycles, unknown dependencies, duplicates and bad durations", () => {
  assert.throws(() => schedule([t("a", 1, ["b"]), t("b", 1, ["a"])]), /Cycle/);
  assert.throws(() => schedule([t("a", 1, ["ghost"])]), /Unknown task/);
  assert.throws(() => schedule([t("a", 1), t("a", 2)]), /Duplicate/);
  assert.throws(() => schedule([t("a", 0)]), /positive duration/);
  assert.throws(() => schedule([t("a", NaN)]), /positive duration/);
});

test("scenario data validates with no problems", () => {
  assert.deepEqual(validate(scenario), []);
});

test("validate finds a broken scenario", () => {
  const bad = { ...scenario, steps: [{ ...STEPS[0], active: ["nope"] }], messages: [{ from: "x", to: "planner", step: 0, text: "hi" }] };
  const problems = validate(bad);
  assert.ok(problems.some((p) => /unknown task/.test(p)));
  assert.ok(problems.some((p) => /unknown station/.test(p)));
});

test("four roles: planner, workers, checker, delivery", () => {
  assert.deepEqual(ROLES.map((r) => r.id), ["planner", "workers", "checker", "delivery"]);
  for (const r of ROLES) assert.ok(TASKS.some((task) => r.lanes.includes(task.lane)), `${r.id} has a task`);
  assert.equal(ROLES.find((r) => r.id === "workers").lanes.length, 3);
});

test("steps run forward in time and the first and last read as expected", () => {
  const sched = schedule(TASKS);
  const minutes = STEPS.map((s) => stepMinute(s, sched));
  assert.deepEqual(minutes, [0, 2, 2, 6, 11, 13, 14, 15, 17, 17]);
  for (let i = 1; i < minutes.length; i++) assert.ok(minutes[i] >= minutes[i - 1]);
  assert.equal(STEPS[0].id, "order");
  assert.equal(STEPS.at(-1).done, true);
});

test("stateAt: step 3 (the handoff) at minute 6", () => {
  const st = stateAt(scenario, 3);
  assert.equal(st.minute, 6);
  assert.deepEqual(st.activeLanes, ["wrapper"]);
  assert.equal(st.status.plan, "done");
  assert.equal(st.status.pick, "done");
  assert.equal(st.status.write, "done");
  assert.equal(st.status.wrap, "running");
  assert.equal(st.status.check, "upcoming");
  // Messages shown up to and including step 3: two from the planner and the item list.
  assert.equal(st.messages.length, 3);
});

test("stateAt: step 0 has nothing done or running, the last step has everything done", () => {
  const first = stateAt(scenario, 0);
  assert.ok(Object.values(first.status).every((s) => s === "upcoming"));
  const last = stateAt(scenario, STEPS.length - 1);
  assert.ok(Object.values(last.status).every((s) => s === "done"));
  assert.equal(last.messages.length, MESSAGES.length);
  assert.throws(() => stateAt(scenario, 99), /No step/);
});

test("stateAt: parallel step shows picker and writer together", () => {
  const st = stateAt(scenario, 2);
  assert.deepEqual(st.activeLanes.sort(), ["picker", "writer"]);
});

test("every task is shown running in some step", () => {
  for (const task of TASKS) assert.ok(Number.isFinite(firstStepIndex(scenario, task.id)), task.id);
});

test("the mistake: the card says Sam, the order says Sasha", () => {
  const msg = MESSAGES.find((m) => m.from === "writer" && m.to === "checker" && m.step === 4);
  assert.match(msg.text, /Dear Sam,/);
  assert.match(ORDER, /Sasha/);
  assert.match(MESSAGES.find((m) => m.from === "checker" && m.to === "writer").text, /Sam but the order says Sasha/);
  assert.match(MESSAGES.find((m) => m.from === "writer" && m.step === 7).text, /Dear Sasha,/);
});

test("copy uses US spelling and no brand or character names", () => {
  const all = JSON.stringify({ ROLES, LANES, TASKS, MESSAGES, STEPS, CAVEAT, ORDER });
  for (const bad of [/colour/i, /favour/i, /behaviour/i, /organis/i, /grey/i, /centre/i, /licence/i, /cancelled/i, /travell/i]) assert.doesNotMatch(all, bad);
  for (const brand of [/santa/i, /rudolph/i, /buddy/i, /grinch/i, /disney/i, /lego/i, /chatgpt/i, /openai/i, /claude/i, /gemini/i, /copilot/i]) assert.doesNotMatch(all, brand);
});

test("the caveat says made-up and not advice", () => {
  assert.match(CAVEAT, /made-up/);
  assert.match(CAVEAT, /Not advice/);
});

test("no prose colons in lesson lines and titles", () => {
  for (const s of STEPS) { assert.doesNotMatch(s.title, /:/); assert.doesNotMatch(s.lesson, /:/); }
});

test("stateAt: handoffs are the messages of that step only", () => {
  assert.deepEqual(stateAt(scenario, 1).handoffs.map((m) => `${m.from}>${m.to}`), ["planner>picker", "planner>writer"]);
  assert.deepEqual(stateAt(scenario, 4).handoffs.map((m) => `${m.from}>${m.to}`), ["writer>checker", "wrapper>checker"]);
  assert.deepEqual(stateAt(scenario, 5).handoffs, []);
});

test("every step has a lesson, an elf line and an AI line", () => {
  for (const s of STEPS) for (const k of ["title", "elf", "ai", "lesson"]) assert.ok(s[k] && s[k].length > (k === "title" ? 3 : 10), `${s.id}.${k}`);
});
