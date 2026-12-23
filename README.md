# Elf Workshop (Gift 11)

![Elf Workshop preview](og/og.png)

Watch one gift order move through a small workshop with four roles (planner, workers, checker and delivery) and see how multi-agent AI workflows split work. Step through ten steps, see each handoff, and read the plain meaning of each step "in an AI workflow". Free, MIT licensed, provided as-is.

Part of the Playing Santa: Gifts Unwrapped series. Find every gift at the [Gifting Apps Hub](https://playing-santa-hub.vercel.app/).

Try it: [Elf Workshop](https://gift-11-elf-workshop.vercel.app/)

No accounts, ads, tracking or network calls, and nothing you do is saved. The app works offline after the first visit. The scenario is made up to show the pattern, and the minutes are invented.

## How to use

1. Read **The order** at the top of the workshop. It is the one request the team works on.
2. Press **Next step** to move through the ten steps. Each step names what happens "In the workshop" and what it means "In an AI workflow".
3. Watch the floor. The station in focus is outlined, a small envelope rides between stations at each handoff, and the box fills up as the work goes along. Messages passed in the step are listed under the text.
4. Press **Back** to go to the previous step, or tap a numbered button to jump to any step. On a keyboard, the left and right arrow keys move between steps.
5. Press **Play** to move on by itself every few seconds, and **Pause** to stop. **Restart** returns to step 1.
6. Read **Who works when**. Each bar is one job and bars that overlap ran side by side. The vertical line is the clock for the step you are on.
7. Read **What the team gained and what it cost** for the totals, then **The four roles** and **Borrow the pattern** for ideas to use in your own work.
8. The step is kept in the address (for example `#step=6`), so you can share a link to one step. If your device asks for reduced motion, the animations are replaced by instant changes.
9. To install the app, use your browser's Install or Add to Home Screen option.

## Stack

Next.js (static export), React and TypeScript from the series template, with the shared Playing Santa tokens and footer, and Framer Motion (loaded lazily with `LazyMotion`) for the handoffs and the timeline. No backend, no database, no third-party scripts, no API keys. The scenario is plain data in `lib/scenario.mjs`. A small pure engine (`lib/engine.mjs`) computes the schedule from each job's dependencies, the summary numbers and the state of each step, so no timing is typed in by hand. Motion uses transform and opacity only. A web app manifest (`public/manifest.webmanifest`) makes the app installable and a service worker (`public/sw.js`) keeps the page for offline use.

## Run it

```
npm install
npm run dev -- -p 9011        # then open http://localhost:9011
npm run build                 # static export to out/
cd out && python3 -m http.server 9011   # serve the built site, then open http://localhost:9011
npm test                      # schedule engine and scenario tests (node:test, Node 20+)
npm run lint
npm run check                 # repo check: LICENSE, README, disclaimer, no third-party scripts, key scan
node scripts/audit.mjs        # validates the scenario and prints the computed schedule
npm run browser-check         # optional: drives headless Chrome against out/ (run npm run build first)
```

## Files

- `lib/scenario.mjs` the roles, jobs, messages and ten steps as data; `lib/engine.mjs` the pure schedule and state engine (no DOM)
- `components/Workshop.tsx` the step-through, summary and roles; `components/Scene.tsx` the workshop floor; `components/Timeline.tsx` the bars and clock; `components/Art.tsx` the elf, icons and gift box
- `components/RegisterSW.tsx` and `public/sw.js` offline support; `public/manifest.webmanifest` and `public/icons/` the install icons
- `lib/series-config.*`, `app/tokens/`, `scripts/check-repo.mjs` come from the Next.js template (do not edit)
- `og/og.png` original Open Graph image (1200 x 630); its OG tags point at https://gift-11-elf-workshop.vercel.app/

## Attributions

All graphics (elves, role icons, gift box, Open Graph image) are original inline SVG; no third-party fonts, images or code beyond Framer Motion (MIT). System fonts only. The elves are generic figures and are not based on any character.

## License

MIT, see `LICENSE`. Hosting: Vercel (`*.vercel.app`); `vercel.json` sets a Content-Security-Policy limited to self (inline scripts are allowed because Next.js emits them).
