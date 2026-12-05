/** A full address written in the requirement's `where`, or a path in it ("Finance › Invoices (/invoices)"). */
const FULL = /https?:\/\/[^\s,;)]+/;
const PATH = /(?:^|[\s(])(\/[^\s,;)]*)/;

/**
 * Where a requirement opens in the app being built: the address its `where` writes, else the path it writes on
 * the app's address, else the app's home. Null when the project says no address for the app.
 */
export function openUrl(appUrl: string | null, where: string | null): string | null {
  const full = where?.match(FULL)?.[0];
  if (full) return full;
  if (!appUrl) return null;
  const path = where?.match(PATH)?.[1];
  if (!path) return appUrl;
  try {
    return new URL(path, appUrl.endsWith("/") ? appUrl : `${appUrl}/`).toString();
  } catch {
    return appUrl;
  }
}
