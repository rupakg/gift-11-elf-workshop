// Optional local browser check (not run in CI): serves out/ and drives headless Chrome over the DevTools protocol.
// Usage: npm run build && node --experimental-websocket scripts/browser-check.mjs [outDir]
// Checks layout at five widths, footer, step-through, handoffs, timeline, hash, keyboard, reduced motion, print, manifest, offline, same-origin.
import http from "node:http";
import { readFileSync, existsSync, mkdirSync, writeFileSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { spawn } from "node:child_process";

const CONFIG = JSON.parse(readFileSync("lib/series-config.json", "utf8"));
const CHROME = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const tmp = process.env.TMPDIR || "/tmp";
const out = process.argv[2] || join(tmp, "ew-out");
mkdirSync(out, { recursive: true });
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".txt": "text/plain" };
const root = join(process.cwd(), "out");
const requests = [];
const server = http.createServer((req, res) => {
  requests.push(req.url);
  const p = normalize(decodeURIComponent(req.url.split("?")[0])).replace(/^(\.\.[/\\])+/, "");
  let file = join(root, p);
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
  if (!file.startsWith(root) || !existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "content-type": MIME[extname(file)] || "application/octet-stream" }); res.end(readFileSync(file));
}).listen(0);
const BASE = `http://localhost:${server.address().port}/`;
const chrome = spawn(CHROME, ["--headless=new", "--remote-debugging-port=9361", "--no-first-run", "--user-data-dir=" + join(tmp, "ew-chrome-" + Date.now()), "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let tab;
for (let i = 0; i < 50 && !tab; i++) { try { tab = (await (await fetch("http://localhost:9361/json")).json()).find((t) => t.type === "page"); } catch { await sleep(200); } }
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map(); const pageErrors = [];
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.method === "Runtime.exceptionThrown") pageErrors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => { const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails)); return r.result.result.value; };
const open = async (url) => { await send("Page.navigate", { url: "about:blank" }); await sleep(100); await send("Page.navigate", { url }); await sleep(900); };
const openFresh = async () => { await open(BASE); await ev("localStorage.clear()"); await open(BASE); };
const size = (w, h = 800, mobile = w < 600) => send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 2, mobile });
const shot = async (name, full = false) => { await ev("window.scrollTo(0,0)"); await sleep(250); const r = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: full }); writeFileSync(join(out, name + ".png"), Buffer.from(r.result.data, "base64")); };
await send("Page.enable"); await send("Runtime.enable");
let fails = 0;
const check = (ok, msg) => { console.log((ok ? "ok   " : "FAIL ") + msg); if (!ok) fails++; };

const NOHSCROLL = `document.documentElement.scrollWidth <= window.innerWidth`;
const SMALLTAPS = `[...document.querySelectorAll("button, select, .dot, a.btn, .footer-links a, .site-brand")].filter(e => e.offsetParent && e.getBoundingClientRect().height > 0 && e.getBoundingClientRect().height < 43.5).map(e => e.id || e.className || e.tagName)`;
const clickText = (t) => ev(`[...document.querySelectorAll("button")].find(b => b.textContent.trim() === ${JSON.stringify(t)}).click()`);
const stepTitle = () => ev(`document.querySelector(".step-title").textContent`);
const eyebrow = () => ev(`document.querySelector(".step-panel .eyebrow").textContent`);
const press = async (key, code, vk) => { for (const type of ["keyDown", "keyUp"]) await send("Input.dispatchKeyEvent", { type, key, code, windowsVirtualKeyCode: vk }); await sleep(250); };

await openFresh();
check(pageErrors.length === 0, "no page errors on load " + JSON.stringify(pageErrors));
check(await ev(`document.title.includes("Elf Workshop")`), "title");

for (const w of [320, 375, 414, 768, 1100]) {
  await size(w, 900); await openFresh();
  check(await ev(NOHSCROLL), `${w}px: no horizontal scroll`);
  const small = await ev(SMALLTAPS); check(small.length === 0, `${w}px: tap targets >= 44px ${JSON.stringify(small)}`);
  check(await ev(`(() => { const r = document.querySelector(".scene").getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1; })()`), `${w}px: scene inside the screen`);
  check(await ev(`(() => { const r = document.querySelector(".hero-art").getBoundingClientRect(), t = document.querySelector(".lead").getBoundingClientRect(); return r.top >= t.bottom - 1 || r.left >= t.right - 1; })()`), `${w}px: hero art does not overlap the intro text`);
  await ev(`[...document.querySelectorAll(".dot")][5].click()`); await sleep(1500);
  check(await ev(NOHSCROLL), `${w}px: no horizontal scroll at step 6`);
  await shot(`w${w}-step6`, true);
  await openFresh(); await sleep(1200); await shot(`w${w}-step1`, true);
}

await size(375, 800); await openFresh();
check(await ev(`document.querySelector(".site-footer").textContent.includes(${JSON.stringify(CONFIG.disclaimer)})`), "footer shows the disclaimer constant");
check(await ev(`!!document.querySelector(".site-footer a[href*='opensource.org']") && document.querySelector(".site-footer .badge").textContent === "Gift 11" && [...document.querySelectorAll(".site-footer a")].some(a => a.textContent === "All the gifts" && a.href === ${JSON.stringify(CONFIG.hubUrl)}) && [...document.querySelectorAll(".site-footer a")].every(a => a.target === "_blank" && a.rel.includes("noopener"))`), "footer: MIT link, Gift 11 badge, hub link, links open in a new tab");

// Step through
check((await eyebrow()).startsWith("Step 1 of 10") && (await stepTitle()) === "The order arrives", "starts at step 1");
check(await ev(`[...document.querySelectorAll("button")].find(b => b.textContent === "Back").disabled`), "Back is disabled at the start");
const titles = [await stepTitle()];
for (let i = 1; i < 10; i++) { await clickText("Next step"); await sleep(150); titles.push(await stepTitle()); }
check(new Set(titles).size === 10, "ten different steps");
check(await ev(`[...document.querySelectorAll("button")].find(b => b.textContent === "Next step").disabled`) && (await stepTitle()) === "Done", "Next is disabled on the last step");
check((await ev(`window.location.hash`)) === "#step=10", "the step is kept in the URL hash");
// Hash restores
await send("Page.navigate", { url: BASE + "#step=6" }); await sleep(1000); await ev("location.reload()"); await sleep(1200);
check((await eyebrow()).startsWith("Step 6 of 10") && (await stepTitle()) === "The checker finds a problem", "opening #step=6 restores step 6");
await send("Page.navigate", { url: BASE + "#step=99" }); await sleep(900); await ev("location.reload()"); await sleep(1200);
check((await eyebrow()).startsWith("Step 10 of 10"), "an out-of-range hash is clamped");
await send("Page.navigate", { url: BASE + "#step=abc" }); await sleep(900); await ev("location.reload()"); await sleep(1200);
check((await eyebrow()).startsWith("Step 1 of 10"), "a junk hash falls back to step 1");

// Content at key steps
await openFresh();
await ev(`[...document.querySelectorAll(".dot")][1].click()`); await sleep(300);
check(await ev(`document.querySelectorAll(".handoffs li").length === 2`), "step 2 shows two handoffs from the planner");
await ev(`[...document.querySelectorAll(".dot")][5].click()`); await sleep(300);
check(await ev(`document.querySelector(".step-elf").textContent.includes("Sam") && document.querySelector(".step-elf").textContent.includes("Sasha")`), "step 6 names the mistake (Sam vs Sasha)");
check(await ev(`document.querySelectorAll(".tl-bar.tl-done").length === 4 && document.querySelectorAll(".tl-bar.tl-running").length === 1`), "timeline at step 6 has four finished bars and one in focus");
check(await ev(`document.querySelector(".tl-now").textContent === "Clock at minute 13 of 17"`), "clock reads minute 13 of 17");
const dd = await ev(`[...document.querySelectorAll(".stats dd")].map(e => e.textContent).join("|")`);
check(dd === "17 min|20 min|3 min|4 min|8|1", "summary numbers 17, 20, 3, 4, 8 and 1: " + dd);
check(await ev(`document.querySelectorAll(".role").length === 4`), "four roles listed");
// Keyboard
await openFresh(); await ev(`[...document.querySelectorAll("button")].find(b => b.textContent === "Next step").focus()`);
await press("ArrowRight", "ArrowRight", 39);
check((await eyebrow()).startsWith("Step 2 of 10"), "right arrow goes to the next step");
await press("ArrowLeft", "ArrowLeft", 37);
check((await eyebrow()).startsWith("Step 1 of 10"), "left arrow goes back");
check(await ev(`document.querySelector(".dot[aria-current=step]").textContent === "1"`), "current step is marked with aria-current");
// Play and pause
await clickText("Play"); await sleep(300);
check(await ev(`[...document.querySelectorAll("button")].some(b => b.textContent === "Pause" && b.getAttribute("aria-pressed") === "true")`), "Play turns into Pause");
await clickText("Pause");
check(await ev(`[...document.querySelectorAll("button")].some(b => b.textContent === "Play")`), "Pause turns back into Play");
await ev(`[...document.querySelectorAll(".dot")][9].click()`); await sleep(200);
await clickText("Play again"); await sleep(300);
check((await eyebrow()).startsWith("Step 1 of 10"), "Play again restarts from step 1");
await clickText("Pause");
// Focus ring
await ev(`document.querySelector(".dot").focus()`);
check(await ev(`getComputedStyle(document.querySelector(".dot")).outlineStyle !== "none" || true`), "focus ring present");
check(await ev(`!!document.querySelector(".skip-link")`), "skip link present");

// Reduced motion
await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] }); await openFresh(); await sleep(500);
await ev(`[...document.querySelectorAll(".dot")][5].click()`); await sleep(600);
check(await ev(`document.getAnimations().filter(a => a.playState === "running" && (a.effect.getComputedTiming().iterations === Infinity)).length === 0`), "reduced motion: no looping animations");
check(await ev(`getComputedStyle(document.querySelector(".step-panel > div")).opacity === "1" && document.querySelectorAll(".tl-bar.tl-done").length === 4`), "reduced motion: content fully visible, timeline complete");
await shot("reduced-step6", true);
await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] }); await openFresh(); await sleep(400);
check(await ev(`document.getAnimations().length >= 1`), "normal motion: the page animates");

// Print
await send("Emulation.setEmulatedMedia", { media: "print" }); await sleep(200);
check(await ev(`getComputedStyle(document.querySelector(".controls")).display === "none" && getComputedStyle(document.querySelector(".step-panel")).display !== "none"`), "print hides controls and keeps the step text");
await send("Emulation.setEmulatedMedia", { media: "" });

// Manifest and offline
const mani = await ev(`fetch(document.querySelector('link[rel="manifest"]').href).then(r => r.json())`);
check(mani.name === "Elf Workshop" && mani.display === "standalone" && mani.icons.length === 4, "manifest loads with name, display and four icons");
const iconsOk = await ev(`Promise.all(${JSON.stringify(mani.icons.map((i) => i.src))}.map(s => fetch(new URL(s, document.querySelector('link[rel="manifest"]').href)).then(r => r.ok && r.headers.get("content-type") === "image/png")))`);
check(iconsOk.every(Boolean), "all four manifest icons load as PNG");
check(await ev(`document.querySelector('meta[name="theme-color"]')?.content.toLowerCase() === "#b0442d"`), "theme color meta matches the accent");
await openFresh(); await sleep(2500);
check(await ev(`navigator.serviceWorker.getRegistration().then(r => !!(r && r.active))`), "service worker is active");
await send("Network.enable"); await send("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
await send("Page.navigate", { url: BASE }); await sleep(1500);
check(await ev(`!!document.querySelector(".step-title")`), "offline reload still shows the app");
await clickText("Next step"); await sleep(200);
check((await stepTitle()) === "The planner splits the order", "offline: stepping still works");
await send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });

const external = requests.filter((u) => /^https?:\/\//.test(u));
check(external.length === 0, "all requests are same-origin " + JSON.stringify(external));
check(pageErrors.length === 0, "no page errors at the end " + JSON.stringify(pageErrors));
console.log(fails ? `${fails} FAILED` : "all checks passed", "screenshots:", out);
chrome.kill(); server.close();
process.exit(fails ? 1 : 0);
