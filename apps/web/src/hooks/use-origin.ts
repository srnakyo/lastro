import { useSyncExternalStore } from "react";

// The address never changes while the page is open: nothing to subscribe to.
const subscribe = () => () => undefined;

/**
 * The dashboard's own address, for the commands it shows (lastro login --url, the MCP URL). The server does not
 * know it, so the page hydrates without it and fills it in the browser right after, with no hydration mismatch.
 */
export function useOrigin(): string {
  return useSyncExternalStore(subscribe, () => window.location.origin, () => "");
}
