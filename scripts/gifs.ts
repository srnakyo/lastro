/**
 * The README GIFs, recorded from a dashboard running on a demo database (never one with real projects): start a
 * server on it, seed it (bun scripts/seed-dev.ts), then, with LASTRO_DATABASE_URL set to that same database:
 *   bun scripts/gifs.ts [base URL] [scene...]
 * Puts agents at work, plays each scene with a visible pointer and writes docs/gifs/<scene>.gif. Some scenes change
 * the demo (an OK, a step checked): seed again before recording them twice.
 */
import { chromium, type Browser, type BrowserContext } from "@playwright/test";
import { fileURLToPath } from "node:url";
import { CURSOR_SCRIPT, Pointer } from "./gifs/cursor";
import { writeGif } from "./gifs/gif";
import { agentsAtWork, demoDatabaseOnly, demoProjects, productionStepPasses } from "./gifs/live";
import { Recorder } from "./gifs/recorder";
import { SCENES, type Live, type Scene } from "./gifs/scenes";

const [base = process.env.LASTRO_URL ?? "http://localhost:4317", ...only] = process.argv.slice(2);
const OUT = fileURLToPath(new URL("../docs/gifs/", import.meta.url));
const FRAMES = fileURLToPath(new URL("../.lastro/.out/gif-frames/", import.meta.url));
const VIEWPORT = { width: 1280, height: 800 };

async function signedIn(browser: Browser): Promise<BrowserContext> {
  const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 });
  await context.addCookies([{ name: "lastro_lang", value: "en", url: base }, { name: "lastro_theme", value: "dark", url: base }]);
  const page = await context.newPage();
  await page.goto(`${base}/sign-in`);
  await page.waitForLoadState("networkidle");
  await page.fill("#email", "dev@lastro.local");
  await page.fill("#password", "lastro-dev-password");
  await page.click("button[type=submit]");
  await page.waitForURL(`${base}/`);
  await page.close();
  await context.addInitScript({ content: CURSOR_SCRIPT });
  return context;
}

async function record(context: BrowserContext, scene: Scene, live: Live) {
  const page = await context.newPage();
  await page.goto(`${base}${scene.path}`);
  await page.waitForLoadState("networkidle");
  await page.locator("#gif-cursor").waitFor({ state: "attached" });
  await page.mouse.move(VIEWPORT.width * 0.62, VIEWPORT.height * 0.55);
  const recorder = new Recorder(`${FRAMES}${scene.name}`);
  await recorder.start(page);
  await scene.play(page, new Pointer(page), live);
  const frames = await recorder.stop();
  await page.close();
  const out = `${OUT}${scene.name}.gif`;
  writeGif(frames, out, { width: 1000, fps: 12, holdSeconds: 1.5 });
  console.log(`${out} (${frames.length} frames)`);
}

await demoDatabaseOnly();
const projects = await demoProjects();
await agentsAtWork(projects);
const shop = projects.get("shop-demo");
if (!shop) throw new Error("no shop-demo project: seed the demo first");
const live: Live = { productionStepPasses: () => productionStepPasses(shop) };
const browser = await chromium.launch();
const context = await signedIn(browser);
for (const scene of SCENES.filter((s) => only.length === 0 || only.includes(s.name))) await record(context, scene, live);
await browser.close();
process.exit(0);
