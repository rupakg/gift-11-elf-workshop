"use client";

import { m, useReducedMotion } from "framer-motion";
import { Elf, GiftBox, RoleIcon } from "./Art";

type Pos = { x: number; y: number };
export const STATIONS: Record<string, Pos> = {
  planner: { x: 170, y: 44 },
  picker: { x: 62, y: 150 },
  wrapper: { x: 170, y: 150 },
  writer: { x: 278, y: 150 },
  checker: { x: 170, y: 260 },
  delivery: { x: 278, y: 260 },
};
const BOX: Pos = { x: 62, y: 260 };
const ROLE_COLOR: Record<string, string> = {
  planner: "var(--c-planner)", picker: "var(--c-workers)", wrapper: "var(--c-workers)", writer: "var(--c-workers)", checker: "var(--c-checker)", delivery: "var(--c-delivery)",
};
const LINES: { from: string; to: string; curve?: Pos }[] = [
  { from: "planner", to: "picker" }, { from: "planner", to: "wrapper" }, { from: "planner", to: "writer" },
  { from: "picker", to: "wrapper" }, { from: "wrapper", to: "checker" }, { from: "writer", to: "checker" },
  { from: "checker", to: "delivery" }, { from: "checker", to: "writer", curve: { x: 196, y: 224 } },
];
const CARD_W = 88;
const CARD_H = 74;

export type LaneState = "active" | "done" | "idle";
export type Handoff = { from: string; to: string; text: string };

type Props = {
  label: string;
  laneStates: Record<string, LaneState>;
  laneLabels: Record<string, string>;
  handoffs: Handoff[];
  seen: Handoff[];
  stepKey: number;
  boxStage: 0 | 1 | 2 | 3;
};

export default function Scene({ label, laneStates, laneLabels, handoffs, seen, stepKey, boxStage }: Props) {
  const reduce = !!useReducedMotion();
  const path = (l: (typeof LINES)[number]) => {
    const a = STATIONS[l.from], b = STATIONS[l.to];
    return l.curve ? `M${a.x} ${a.y} Q${l.curve.x} ${l.curve.y} ${b.x} ${b.y}` : `M${a.x} ${a.y} L${b.x} ${b.y}`;
  };
  const isNow = (l: (typeof LINES)[number]) => handoffs.some((h) => h.from === l.from && h.to === l.to);
  const wasSeen = (l: (typeof LINES)[number]) => seen.some((h) => h.from === l.from && h.to === l.to);

  return (
    <svg className="scene" viewBox="0 0 340 310" role="img" aria-label={label}>
      {/* workers bracket */}
      <rect x="6" y="95" width="328" height="103" rx="20" fill="var(--c-workers)" fillOpacity="0.07" stroke="var(--c-workers)" strokeOpacity="0.35" strokeDasharray="4 5" />
      <text x="20" y="106" className="scene-cap">WORKERS</text>

      {/* flow lines sit behind the cards */}
      {LINES.map((l) => (
        <path key={`${l.from}-${l.to}`} d={path(l)} fill="none" strokeLinecap="round"
          stroke={isNow(l) ? "var(--accent)" : wasSeen(l) ? "var(--text)" : "var(--border)"}
          strokeOpacity={isNow(l) ? 1 : wasSeen(l) ? 0.35 : 1}
          strokeWidth={isNow(l) ? 3.5 : 2.5} strokeDasharray={l.curve ? "3 6" : undefined} />
      ))}

      {/* the gift box */}
      <g transform={`translate(${BOX.x} ${BOX.y - 6})`}><GiftBox stage={boxStage} /></g>
      <text x={BOX.x} y={BOX.y + 36} textAnchor="middle" className="scene-label">The box</text>

      {/* stations */}
      {Object.entries(STATIONS).map(([lane, p]) => {
        const state = laneStates[lane] ?? "idle";
        const color = ROLE_COLOR[lane];
        const active = state === "active";
        return (
          <g key={lane}>
          <rect x={p.x - CARD_W / 2} y={p.y - CARD_H / 2} width={CARD_W} height={CARD_H} rx="18" fill="var(--bg)" />
          <g transform={`translate(${p.x} ${p.y})`} style={{ opacity: active || state === "done" ? 1 : 0.62, transition: "opacity var(--dur-base) var(--ease-out)" }}>
            {active && (
              <m.rect x={-CARD_W / 2 - 5} y={-CARD_H / 2 - 5} width={CARD_W + 10} height={CARD_H + 10} rx="22" fill="none" stroke={color} strokeWidth="3"
                initial={{ opacity: 0.55 }} animate={reduce ? { opacity: 0.55 } : { opacity: [0.2, 0.7, 0.2] }}
                transition={reduce ? { duration: 0 } : { duration: 2.2, repeat: Infinity, ease: "easeInOut" }} />
            )}
            <rect x={-CARD_W / 2} y={-CARD_H / 2} width={CARD_W} height={CARD_H} rx="18" fill={active ? "var(--surface)" : "var(--surface-2)"} stroke={color} strokeWidth={active ? 3 : 1.5} />
            <m.g animate={active && !reduce ? { y: [0, -3, 0] } : { y: 0 }} transition={active && !reduce ? { duration: 1.2, repeat: Infinity, ease: "easeInOut" } : { duration: 0 }}>
              <g transform="translate(-20 -4)"><Elf hat={color} scale={0.8} /></g>
            </m.g>
            <g transform="translate(24 -8)" style={{ color }}><RoleIcon lane={lane} /></g>
            <text x="0" y="31" textAnchor="middle" className="scene-label">{laneLabels[lane]}</text>
            {state === "done" && (
              <g transform={`translate(${CARD_W / 2 - 6} ${-CARD_H / 2 + 6})`}>
                <circle r="9" fill="var(--c-workers)" stroke="var(--surface)" strokeWidth="2" />
                <path d="M-4 0l2.8 2.8 5.2-5.6" fill="none" stroke="var(--on-accent)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </g>
            )}
          </g>
          </g>
        );
      })}

      {/* handoff tokens ride from sender to receiver, then rest by the receiver until the next step */}
      {handoffs.map((h, i) => {
        const from = STATIONS[h.from], to = STATIONS[h.to];
        // rest at the upper right of the station card, clear of the WORKERS caption; clamp inside the view box
        const rx = Math.min(to.x + 26 + (i - (handoffs.length - 1) / 2) * 14, 322);
        return (
          <m.g key={`${stepKey}-${h.from}-${h.to}`}
            initial={reduce ? { x: rx, y: to.y - 34, opacity: 0 } : { x: from.x, y: from.y, opacity: 0, scale: 0.6 }}
            animate={{ x: rx, y: to.y - 34, opacity: 1, scale: 1 }}
            transition={reduce ? { duration: 0.01 } : { type: "spring", stiffness: 70, damping: 16, delay: 0.15 + i * 0.12 }}
            style={{ transformBox: "fill-box", transformOrigin: "center" }}>
            <g transform="translate(-10 -7) scale(0.7)">
              <rect width="28" height="20" rx="4" fill="var(--accent)" stroke="var(--surface)" strokeWidth="2" />
              <path d="M2 3l12 9L26 3" fill="none" stroke="var(--on-accent)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </g>
          </m.g>
        );
      })}
    </svg>
  );
}
