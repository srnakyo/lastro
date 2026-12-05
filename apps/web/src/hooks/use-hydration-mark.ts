import { useEffect } from "react";

/**
 * Marks the page as hydrated (`<html data-hydrated>`) once React has taken over the server's HTML: before it,
 * a button shows but does nothing. Browser tests wait for it before clicking.
 */
export function useHydrationMark() {
  useEffect(() => {
    document.documentElement.dataset.hydrated = "";
  }, []);
}
