// Pure scenario engine: schedule, stats and step state. No DOM, no randomness.
// All arithmetic for the page happens here so tests can check it.

/** Earliest-start schedule: each task starts when all of its `after` tasks have ended. Throws on a missing task or a cycle. */
export function schedule(tasks) {
  const byId = new Map();
  for (const t of tasks) {
    if (byId.has(t.id)) throw new Error(`Duplicate task id: ${t.id}`);
    if (!Number.isFinite(t.duration) || t.duration <= 0) throw new Error(`Task ${t.id} needs a positive duration`);
    byId.set(t.id, t);
  }
  const done = new Map();
  const visiting = new Set();
  const visit = (id) => {
    if (done.has(id)) return done.get(id);
    const t = byId.get(id);
    if (!t) throw new Error(`Unknown task: ${id}`);
    if (visiting.has(id)) throw new Error(`Cycle at task: ${id}`);
    visiting.add(id);
    const start = t.after.length ? Math.max(...t.after.map((d) => visit(d).end)) : 0;
    visiting.delete(id);
    const row = { id, start, end: start + t.duration };
    done.set(id, row);
    return row;
  };
  for (const t of tasks) visit(t.id);
  return Object.fromEntries(tasks.map((t) => [t.id, done.get(t.id)]));
}

/** The numbers the summary shows. */
export function stats(tasks, messages) {
  const sched = schedule(tasks);
  const total = Math.max(...Object.values(sched).map((r) => r.end));
  const solo = tasks.reduce((sum, t) => sum + t.duration, 0);
  const rework = tasks.filter((t) => t.rework);
  const reviewIds = new Set([...tasks.filter((t) => t.lane === "checker" || t.rework).map((t) => t.id)]);
  const review = tasks.filter((t) => reviewIds.has(t.id)).reduce((sum, t) => sum + t.duration, 0);
  return {
    totalMinutes: total,
    soloMinutes: solo,
    savedMinutes: solo - total,
    handoffs: messages.length,
    reviewMinutes: review,
    mistakesCaught: rework.length,
  };
}

/** Minute on the clock for a step, from its schedule reference. */
export function stepMinute(step, sched) {
  const row = sched[step.at.task];
  if (!row) throw new Error(`Step ${step.id} points at unknown task ${step.at.task}`);
  return step.at.edge === "start" ? row.start : row.end;
}

/**
 * What the page draws at a given step.
 * @returns {{ minute: number, handoffs: {from: string, to: string, step: number, text: string}[], activeTasks: string[], activeLanes: string[], status: Record<string, "running" | "done" | "upcoming">, messages: {from: string, to: string, step: number, text: string}[], laneIds: string[] }}
 */
export function stateAt(scenario, index) {
  const { tasks, steps, messages, lanes } = scenario;
  const sched = schedule(tasks);
  const step = steps[index];
  if (!step) throw new Error(`No step ${index}`);
  const minute = stepMinute(step, sched);
  const activeTasks = tasks.filter((t) => step.active.includes(t.id));
  const activeLanes = [...new Set(activeTasks.map((t) => t.lane))];
  /** @type {Record<string, "running" | "done" | "upcoming">} */
  const status = {};
  for (const t of tasks) {
    const row = sched[t.id];
    // A task is "done" once its step has been reached and the clock is past its end; "running" if active in this step; otherwise upcoming.
    if (step.active.includes(t.id)) status[t.id] = "running";
    else if (row.end <= minute && firstStepIndex(scenario, t.id) <= index) status[t.id] = "done";
    else status[t.id] = "upcoming";
  }
  const seen = messages.filter((m) => m.step <= index);
  const handoffs = messages.filter((m) => m.step === index);
  return { minute, handoffs, activeTasks: activeTasks.map((t) => t.id), activeLanes, status, messages: seen, laneIds: lanes.map((l) => l.id) };
}

/** First step index at which a task is shown running, or Infinity. */
export function firstStepIndex(scenario, taskId) {
  const i = scenario.steps.findIndex((s) => s.active.includes(taskId));
  return i < 0 ? Infinity : i;
}

/** Checks the data hangs together. Returns a list of problems (empty means fine). */
export function validate(scenario) {
  const problems = [];
  const { roles, lanes, tasks, steps, messages } = scenario;
  const laneIds = new Set(lanes.map((l) => l.id));
  const roleIds = new Set(roles.map((r) => r.id));
  let sched;
  try { sched = schedule(tasks); } catch (e) { return [e.message]; }
  for (const l of lanes) if (!roleIds.has(l.role)) problems.push(`Lane ${l.id} has unknown role ${l.role}`);
  for (const r of roles) for (const l of r.lanes) if (!laneIds.has(l)) problems.push(`Role ${r.id} lists unknown lane ${l}`);
  for (const t of tasks) if (!laneIds.has(t.lane)) problems.push(`Task ${t.id} has unknown lane ${t.lane}`);
  let last = -1;
  steps.forEach((s, i) => {
    for (const a of s.active) if (!sched[a]) problems.push(`Step ${s.id} has unknown task ${a}`);
    let m;
    try { m = stepMinute(s, sched); } catch (e) { problems.push(e.message); return; }
    if (m < last) problems.push(`Step ${s.id} goes back in time (${m} < ${last})`);
    last = m;
    for (const t of s.active) if (sched[t] && sched[t].start > m) problems.push(`Step ${s.id} shows ${t} before it starts`);
  });
  const stationIds = new Set([...laneIds, ...roleIds]);
  for (const msg of messages) {
    if (!stationIds.has(msg.from) || !stationIds.has(msg.to)) problems.push(`Message ${msg.from} to ${msg.to} uses an unknown station`);
    if (!steps[msg.step]) problems.push(`Message ${msg.from} to ${msg.to} uses unknown step ${msg.step}`);
  }
  return problems;
}
