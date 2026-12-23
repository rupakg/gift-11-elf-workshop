"use client";

import { m, useReducedMotion } from "framer-motion";
import { LANES, TASKS } from "../lib/scenario.mjs";

type Row = { id: string; start: number; end: number };
type Props = { sched: Record<string, Row>; status: Record<string, "running" | "done" | "upcoming">; minute: number; total: number };

const LANE_COLOR: Record<string, string> = {
  planner: "var(--c-planner)", picker: "var(--c-workers)", wrapper: "var(--c-workers)", writer: "var(--c-workers)", checker: "var(--c-checker)", delivery: "var(--c-delivery)",
};

export default function Timeline({ sched, status, minute, total }: Props) {
  const reduce = !!useReducedMotion();
  const ticks = Array.from({ length: Math.floor(total / 5) + 1 }, (_, i) => i * 5);
  const pct = (n: number) => `${(n / total) * 100}%`;
  const spring = reduce ? { duration: 0 } : { type: "spring" as const, stiffness: 120, damping: 20 };
  return (
    <div className="timeline" role="group" aria-label="Timeline of who works when, in minutes">
     <div className="tl-body">
      <div className="tl-row tl-axis" aria-hidden="true">
        <span />
        <div className="tl-track">{ticks.map((t) => <span key={t} className="tl-tick" style={{ left: pct(t) }}>{t}</span>)}</div>
      </div>
      {LANES.map((lane) => {
        const tasks = TASKS.filter((t) => t.lane === lane.id);
        return (
          <div className="tl-row" key={lane.id}>
            <span className="tl-label">{lane.label}</span>
            <div className="tl-track">
              {ticks.map((t) => <span key={t} className="tl-grid" style={{ left: pct(t) }} aria-hidden="true" />)}
              {tasks.map((t) => {
                const row = sched[t.id];
                const st = status[t.id];
                return (
                  <div key={t.id} className={`tl-bar tl-${st}${t.rework ? " tl-rework" : ""}`} style={{ left: pct(row.start), width: pct(row.end - row.start), color: LANE_COLOR[lane.id] }}>
                    <m.span className="tl-fill" initial={false} animate={{ scaleX: st === "upcoming" ? 0 : 1 }} transition={spring} />
                    <span className="visually-hidden">{`${t.label}, minute ${row.start} to ${row.end}, ${st === "upcoming" ? "not started yet" : st === "running" ? "in focus" : "done"}`}</span>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
      {/* the clock: a full-height layer whose right edge is moved to the current minute */}
      <div className="tl-clockwrap" aria-hidden="true">
        <m.div className="tl-clock" initial={false} animate={{ x: `${(minute / total) * 100 - 100}%` }} transition={spring} />
      </div>
     </div>
      <p className="tl-now" role="status">{`Clock at minute ${minute} of ${total}`}</p>
    </div>
  );
}
