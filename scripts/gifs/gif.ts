import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Frame } from "./recorder";

/** The frames as ffmpeg's concat list: each shown until the next one was painted, the last one held. */
function concatList(frames: Frame[], holdSeconds: number) {
  const lines = frames.flatMap((frame, i) => {
    const next = frames[i + 1];
    const seconds = next ? Math.max(next.at - frame.at, 0.01) : holdSeconds;
    return [`file '${frame.file}'`, `duration ${seconds.toFixed(3)}`];
  });
  // The concat demuxer drops the last duration unless the last file comes once more.
  const last = frames.at(-1);
  return [...lines, ...(last ? [`file '${last.file}'`] : [])].join("\n");
}

/** Writes a looping GIF from the frames: an even frame rate, scaled down, one palette for the whole clip. */
export function writeGif(frames: Frame[], out: string, options: { width: number; fps: number; holdSeconds: number }) {
  const first = frames[0];
  if (!first) throw new Error(`no frames for ${out}`);
  const list = join(dirname(first.file), "frames.txt");
  writeFileSync(list, concatList(frames, options.holdSeconds));
  mkdirSync(dirname(out), { recursive: true });
  const filter = `fps=${options.fps},scale=${options.width}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=160:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle`;
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", list, "-vf", filter, "-loop", "0", out]);
}
