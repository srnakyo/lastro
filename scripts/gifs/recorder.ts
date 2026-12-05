import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { CDPSession, Page } from "@playwright/test";

export interface Frame {
  file: string;
  /** When the browser painted it, in seconds. */
  at: number;
}

interface ScreencastFrame {
  data: string;
  sessionId: number;
  metadata: { timestamp?: number };
}

/** Keeps every frame the browser paints, sharp, with when it was painted (Chrome's screencast, not a video). */
export class Recorder {
  private readonly frames: Frame[] = [];
  private cdp: CDPSession | null = null;

  constructor(private readonly dir: string) {
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
  }

  async start(page: Page) {
    this.cdp = await page.context().newCDPSession(page);
    this.cdp.on("Page.screencastFrame", (frame: ScreencastFrame) => this.keep(frame));
    await this.cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
  }

  private keep(frame: ScreencastFrame) {
    const file = join(this.dir, `${String(this.frames.length).padStart(5, "0")}.png`);
    writeFileSync(file, Buffer.from(frame.data, "base64"));
    this.frames.push({ file, at: frame.metadata.timestamp ?? Date.now() / 1000 });
    this.cdp?.send("Page.screencastFrameAck", { sessionId: frame.sessionId }).catch(() => {});
  }

  async stop(): Promise<Frame[]> {
    await this.cdp?.send("Page.stopScreencast");
    await this.cdp?.detach();
    return this.frames;
  }
}
