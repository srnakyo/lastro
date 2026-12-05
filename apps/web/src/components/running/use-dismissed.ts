import { useEffect, useState } from "react";

const KEY = "lastro.dock.dismissed";

type Dismissed = Record<string, number>;

function read(): Dismissed {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Dismissed;
  } catch {
    return {};
  }
}

/**
 * The tabs hidden from the dock, each with the sign of life it was hidden at: a project comes back on its own
 * once its agents move again. Kept in the browser.
 */
export function useDismissed() {
  const [dismissed, setDismissed] = useState<Dismissed>({});
  useEffect(() => setDismissed(read()), []);
  const dismiss = (key: string, at: Date | string) =>
    setDismissed((d) => {
      const next = { ...d, [key]: new Date(at).getTime() };
      localStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  const hidden = (key: string, at: Date | string) => (dismissed[key] ?? 0) >= new Date(at).getTime();
  return { dismiss, hidden };
}
