"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LazyMotion, domAnimation, m, useReducedMotion } from "framer-motion";
import { schedule, stateAt, stats } from "../lib/engine.mjs";
import { ROLES, LANES, TASKS, MESSAGES, STEPS, ORDER, CAVEAT } from "../lib/scenario.mjs";
import Scene, { type LaneState } from "./Scene";
import Timeline from "./Timeline";

const scenario = { roles: ROLES, lanes: LANES, tasks: TASKS, messages: MESSAGES, steps: STEPS };
const SCHED = schedule(TASKS);
const STATS = stats(TASKS, MESSAGES);
const LAST = STEPS.length - 1;
const STEP_MS = 6500;
const LANE_LABEL: Record<string, string> = Object.fromEntries(LANES.map((l) => [l.id, l.label]));
const clampStep = (n: number) => Math.min(LAST, Math.max(0, n));

function readHash(): number {
  const match = /step=(\d+)/.exec(window.location.hash);
  return match ? clampStep(Number(match[1]) - 1) : 0;
}

export default function Workshop() {
  const reduce = !!useReducedMotion();
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const ready = useRef(false);

  useEffect(() => { setIndex(readHash()); ready.current = true; }, []);
  useEffect(() => {
    if (!ready.current) return;
    const url = index === 0 ? window.location.pathname + window.location.search : `#step=${index + 1}`;
    window.history.replaceState(null, "", url);
  }, [index]);
  useEffect(() => {
    if (!playing) return;
    if (index >= LAST) { setPlaying(false); return; }
    const t = setTimeout(() => setIndex((i) => clampStep(i + 1)), STEP_MS);
    return () => clearTimeout(t);
  }, [playing, index]);

  const go = useCallback((n: number) => { setPlaying(false); setIndex(clampStep(n)); }, []);
  const step = STEPS[index];
  const st = useMemo(() => stateAt(scenario, index), [index]);
  const done = index === LAST;

  const laneStates = useMemo(() => {
    const out: Record<string, LaneState> = {};
    for (const lane of LANES) {
      const mine = TASKS.filter((t) => t.lane === lane.id);
      const running = mine.some((t) => st.status[t.id] === "running");
      const anyDone = mine.some((t) => st.status[t.id] === "done");
      out[lane.id] = running ? "active" : anyDone ? "done" : "idle";
    }
    return out;
  }, [st]);

  // Items show once the picker is done (step 3 on); the wrapped lid shows when the wrapper finishes (step 4 on); the check mark shows after delivery.
  const stageFixed: 0 | 1 | 2 | 3 = index >= 9 ? 3 : index >= 4 ? 2 : index >= 3 ? 1 : 0;

  const activeNames = st.activeLanes.map((l: string) => LANE_LABEL[l]);
  const sceneLabel = `Workshop floor at minute ${st.minute}. ${activeNames.length ? `In focus: ${activeNames.join(" and ")}.` : "Nobody is working yet."} ${st.handoffs.length ? `Handoffs this step: ${st.handoffs.map((h: { from: string; to: string }) => `${LANE_LABEL[h.from]} to ${LANE_LABEL[h.to]}`).join(", ")}.` : ""}`;

  const onKey = (e: React.KeyboardEvent) => {
    const el = e.target as HTMLElement;
    if (el.closest("input, textarea, select")) return;
    if (e.key === "ArrowRight") { e.preventDefault(); go(index + 1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); go(index - 1); }
  };

  const reviewBeatsSaved = STATS.reviewMinutes > STATS.savedMinutes;

  return (
    <LazyMotion features={domAnimation} strict>
      <section className="player bezel" aria-labelledby="player-title" onKeyDown={onKey}>
        <div className="card">
          <p className="order"><span className="order-tag">The order</span> {ORDER}</p>
          <h2 id="player-title" className="visually-hidden">Step through the workshop</h2>

          <div className="scene-wrap">
            <Scene label={sceneLabel} laneStates={laneStates} laneLabels={LANE_LABEL} handoffs={st.handoffs} seen={st.messages} stepKey={index} boxStage={stageFixed} />
          </div>

          <div className="step-panel" aria-live="polite" aria-atomic="true">
            <m.div key={step.id} initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={reduce ? { duration: 0 } : { duration: 0.45, ease: [0.32, 0.72, 0, 1] }}>
              <p className="eyebrow">{`Step ${index + 1} of ${STEPS.length}  \u00b7  minute ${st.minute}`}</p>
              <h3 className="step-title">{step.title}</h3>
              <p className="step-elf"><strong>In the workshop.</strong> {step.elf}</p>
              <p className="step-ai"><strong>In an AI workflow.</strong> {step.ai}</p>
              {st.handoffs.length > 0 && (
                <ul className="handoffs" aria-label="Messages passed in this step">
                  {st.handoffs.map((h: { from: string; to: string; text: string }) => (
                    <li key={h.from + h.to}><span className="handoff-who">{LANE_LABEL[h.from]} to {LANE_LABEL[h.to]}</span><span className="handoff-text">{h.text}</span></li>
                  ))}
                </ul>
              )}
              <p className="takeaway"><span className="badge">Takeaway</span> {step.lesson}</p>
            </m.div>
          </div>

          <div className="controls" role="group" aria-label="Step controls">
            <button type="button" className="btn btn--ghost" onClick={() => go(index - 1)} disabled={index === 0}>Back</button>
            <button type="button" className="btn" onClick={() => go(index + 1)} disabled={done}>Next step</button>
            <button type="button" className="btn btn--ghost" onClick={() => { if (done) { setIndex(0); setPlaying(true); } else setPlaying((p) => !p); }} aria-pressed={playing}>
              {playing ? "Pause" : done ? "Play again" : "Play"}
            </button>
            <button type="button" className="btn btn--ghost" onClick={() => go(0)} disabled={index === 0}>Restart</button>
          </div>
          <ol className="dots" aria-label="Jump to a step">
            {STEPS.map((s, i) => (
              <li key={s.id}>
                <button type="button" className="dot" aria-current={i === index ? "step" : undefined} aria-label={`Go to step ${i + 1}, ${s.title}`} onClick={() => go(i)}>
                  <span aria-hidden="true">{i + 1}</span>
                </button>
              </li>
            ))}
          </ol>
          <p className="help">Tip: use the left and right arrow keys to move between steps. Play moves on every few seconds, and Pause stops it.</p>
        </div>
      </section>

      <section className="bezel" aria-labelledby="timeline-title">
        <div className="card">
          <h2 id="timeline-title" className="h-section">Who works when</h2>
          <p className="help">Each bar is one job, in minutes. Bars that overlap ran side by side. The line is the clock for the step you are on.</p>
          <Timeline sched={SCHED} status={st.status} minute={st.minute} total={STATS.totalMinutes} />
        </div>
      </section>

      <section className="bezel" aria-labelledby="summary-title">
        <div className="card">
          <h2 id="summary-title" className="h-section">What the team gained and what it cost</h2>
          <dl className="stats">
            <div><dt>Team finish</dt><dd>{STATS.totalMinutes} min</dd></div>
            <div><dt>One elf, one job after another</dt><dd>{STATS.soloMinutes} min</dd></div>
            <div><dt>Saved by working side by side</dt><dd>{STATS.savedMinutes} min</dd></div>
            <div><dt>Spent checking and fixing</dt><dd>{STATS.reviewMinutes} min</dd></div>
            <div><dt>Handoffs</dt><dd>{STATS.handoffs}</dd></div>
            <div><dt>Mistakes caught</dt><dd>{STATS.mistakesCaught}</dd></div>
          </dl>
          <p>
            Working side by side saved {STATS.savedMinutes} minutes, because the writer ran while the picker and the wrapper worked. The check and the fix took {STATS.reviewMinutes} minutes
            {reviewBeatsSaved ? ", more than the side-by-side work saved" : ""} and caught a wrong name on the card before the box went out. Whether that trade is worth it depends on what a mistake would cost.
          </p>
        </div>
      </section>

      <section className="roles" aria-labelledby="roles-title">
        <h2 id="roles-title" className="h-section">The four roles</h2>
        <div className="role-grid">
          {ROLES.map((r, i) => (
            <div className="bezel" key={r.id}>
              <article className={`card role role-${r.id}`}>
                <p className="eyebrow">{`Role ${i + 1}`}</p>
                <h3>{r.name}</h3>
                <p>{r.elf}</p>
                <p className="role-ai">{r.ai}</p>
              </article>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="borrow-title" className="borrow">
        <h2 id="borrow-title" className="h-section">Borrow the pattern</h2>
        <ul className="borrow-list">
          <li>Write the goal so a stranger could tell when it is done.</li>
          <li>Split a job only where the parts do not need each other. A chain of dependent jobs cannot go faster by adding workers.</li>
          <li>Give each worker one narrow job and only the information it needs.</li>
          <li>Let a reviewer check the result against the original goal, and send back one specific fix.</li>
          <li>Decide in advance how many times a job can be sent back before a person steps in.</li>
        </ul>
        <p className="caveat">{CAVEAT}</p>
      </section>
    </LazyMotion>
  );
}
