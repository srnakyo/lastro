import { setPreference, type Preference } from "@/fns/workspaces";
import { useRefreshViewer } from "./use-refresh-viewer";

/** Saves a screen preference (language, theme, projects view) and redraws the app with it. */
export function usePreference() {
  const refresh = useRefreshViewer();
  return async (name: Preference, value: string) => {
    await setPreference({ data: { name, value } });
    await refresh();
  };
}
