import type { Translate } from "@/lib/i18n";

/** "just now", "4 min ago": how long since a sign of life, to the minute. */
export function agoLabel(t: Translate, at: Date | string, now = Date.now()) {
  const minutes = Math.floor((now - new Date(at).getTime()) / 60_000);
  return minutes < 1 ? t("run.ago.now") : t("run.ago.min", { n: minutes });
}
