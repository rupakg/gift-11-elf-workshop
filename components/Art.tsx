// Original inline SVG art for the workshop. Generic, friendly elf figures (no characters or brands) and simple role icons.
// Everything is drawn around the origin so a parent <g transform> can place it.

/** A round-faced elf with a pointed hat. `hat` is any CSS color. */
export function Elf({ hat, scale = 1 }: { hat: string; scale?: number }) {
  return (
    <g transform={`scale(${scale})`}>
      {/* body */}
      <path d="M-11 24c0-9 5-15 11-15s11 6 11 15v3h-22z" fill={hat} fillOpacity="0.9" />
      <path d="M-11 24h22" stroke="var(--surface)" strokeOpacity="0.55" strokeWidth="2" />
      {/* ears */}
      <path d="M-9 -2 -17 -6 -9 -9zM9 -2 17 -6 9 -9z" fill="var(--elf-skin)" stroke="var(--elf-line)" strokeWidth="1" strokeLinejoin="round" />
      {/* head */}
      <circle cx="0" cy="0" r="10" fill="var(--elf-skin)" stroke="var(--elf-line)" strokeWidth="1.2" />
      <circle cx="-3.6" cy="-0.5" r="1.2" fill="var(--elf-line)" />
      <circle cx="3.6" cy="-0.5" r="1.2" fill="var(--elf-line)" />
      <path d="M-3 3.6q3 2.6 6 0" fill="none" stroke="var(--elf-line)" strokeWidth="1.2" strokeLinecap="round" />
      {/* hat */}
      <path d="M-11 -6C-8 -18-3 -26 7 -32c-1 8 2 17 4 26z" fill={hat} />
      <path d="M-11.5 -6.5h23" stroke="var(--surface)" strokeOpacity="0.7" strokeWidth="3" strokeLinecap="round" />
      <circle cx="8" cy="-33" r="3.4" fill="var(--surface)" stroke={hat} strokeWidth="1.2" />
    </g>
  );
}

type IconProps = { lane: string };

/** Small 24 by 24 icons centered on the origin. */
export function RoleIcon({ lane }: IconProps) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  switch (lane) {
    case "planner": // clipboard with checklist
      return (<g {...common}><rect x="-9" y="-10" width="18" height="21" rx="3" /><path d="M-4 -10v-2h8v2M-5 -3h2M0 -3h5M-5 3h2M0 3h5" /></g>);
    case "picker": // basket with a handle
      return (<g {...common}><path d="M-10 -1h20l-2 11h-16zM-6 -1l3-8M6 -1l-3-8" /><path d="M-4 4v3M0 4v3M4 4v3" /></g>);
    case "wrapper": // ribbon bow
      return (<g {...common}><path d="M0 2c-4-8-12-8-12-3s6 5 12 3zM0 2c4-8 12-8 12-3s-6 5-12 3z" /><path d="M0 2l-5 9M0 2l5 9" /></g>);
    case "writer": // pencil
      return (<g {...common}><path d="M-8 9l1-5 11-11 4 4-11 11zM2 -5l4 4" /></g>);
    case "checker": // magnifier with a check
      return (<g {...common}><circle cx="-2" cy="-2" r="8" /><path d="M-5.5 -2l2.5 2.5 4.5-5M4 4l6 6" /></g>);
    case "delivery": // wagon with a parcel
      return (<g {...common}><rect x="-9" y="-9" width="12" height="11" rx="1.5" /><path d="M-9 4h18l-2 4h-14z" /><circle cx="-5" cy="10.5" r="1.4" /><circle cx="5" cy="10.5" r="1.4" /></g>);
    default:
      return null;
  }
}

/** The gift box that fills up as the work moves along. `stage` 0 empty, 1 items, 2 wrapped, 3 sent. */
export function GiftBox({ stage }: { stage: 0 | 1 | 2 | 3 }) {
  return (
    <g>
      {/* items peeking out of the open box */}
      <g style={{ opacity: stage === 1 ? 1 : 0, transition: "opacity var(--dur-slow) var(--ease-out)" }}>
        <rect x="-14" y="-24" width="9" height="16" rx="1.5" fill="var(--c-workers)" />
        <rect x="-3" y="-20" width="9" height="12" rx="4" fill="var(--c-checker)" />
        <rect x="8" y="-22" width="8" height="14" rx="3" fill="var(--c-delivery)" />
      </g>
      <rect x="-22" y="-8" width="44" height="30" rx="4" fill="var(--surface-2)" stroke="var(--c-workers)" strokeWidth="2.5" strokeDasharray={stage === 0 ? "5 4" : "0"} />
      {/* wrapped lid and ribbon */}
      <g style={{ opacity: stage >= 2 ? 1 : 0, transition: "opacity var(--dur-slow) var(--ease-out)" }}>
        <rect x="-25" y="-15" width="50" height="14" rx="4" fill="var(--accent)" />
        <rect x="-3" y="-15" width="6" height="37" fill="var(--surface)" fillOpacity="0.85" />
        <path d="M0 -15c-3-9-12-9-12-4s7 5 12 4zM0 -15c3-9 12-9 12-4s-7 5-12 4z" fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" />
      </g>
      {/* sent check */}
      <g style={{ opacity: stage === 3 ? 1 : 0, transition: "opacity var(--dur-slow) var(--ease-out)" }}>
        <circle cx="20" cy="-20" r="9" fill="var(--c-workers)" />
        <path d="M15.5 -20l3 3 6-6.5" fill="none" stroke="var(--on-accent)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </g>
  );
}

/** Hero art: a larger elf holding up a gift box. Decorative. */
export function HeroArt() {
  return (
    <svg className="hero-svg" viewBox="0 0 280 230" role="img" aria-label="A friendly workshop elf holding a wrapped gift box">
      <ellipse cx="140" cy="212" rx="96" ry="10" fill="var(--text)" fillOpacity="0.07" />
      <g transform="translate(120 112)"><g className="hero-elf"><Elf hat="var(--accent)" scale={3.2} /></g></g>
      <g transform="translate(200 150)"><g className="hero-box">
        <rect x="-34" y="-8" width="68" height="46" rx="6" fill="var(--surface)" stroke="var(--c-workers)" strokeWidth="3" />
        <rect x="-38" y="-20" width="76" height="20" rx="6" fill="var(--c-workers)" />
        <rect x="-4" y="-20" width="8" height="58" fill="var(--surface)" fillOpacity="0.85" />
        <path d="M0 -20c-4-14-18-14-18-6s11 8 18 6zM0 -20c4-14 18-14 18-6s-11 8-18 6z" fill="none" stroke="var(--c-workers)" strokeWidth="3.4" strokeLinecap="round" />
      </g></g>
      <g className="hero-spark" fill="var(--c-checker)"><path d="M44 52l4 9 9 4-9 4-4 9-4-9-9-4 9-4zM244 40l3 6 6 3-6 3-3 6-3-6-6-3 6-3z" /></g>
    </svg>
  );
}
