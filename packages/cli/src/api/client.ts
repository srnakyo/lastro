import { requireCredentials, type Credentials } from "../config/credentials";
import { Autostart } from "./autostart";
import { isLocal, serverDown } from "./offline";
import { versionCheck } from "./version-check";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: unknown,
  ) {
    super(message);
  }
}

/** The server did not answer: it is down or unreachable. Work that can wait (a run) is kept and sent later. */
export class OfflineError extends ApiError {
  constructor(url: string, readonly starting = false) {
    super(0, "OFFLINE", starting ? `the Lastro server at ${url} was down; it is starting (lastro autostart)` : `the Lastro server at ${url} does not answer (down or unreachable)${isLocal(url) ? "; `lastro autostart` tells the CLI how to start it" : ""}`, null);
  }
}

/** What the client does with a local server it finds down: start it and wait, only start it (a hook), or nothing. */
export type RevivalMode = "wait" | "kick" | "off";

/** Calls the Lastro server's /api/v1 with the stored token. A local server found down is started again, once. */
export class LastroClient {
  private readonly autostart: Autostart;

  constructor(
    private readonly credentials: Credentials = requireCredentials(),
    private readonly revival: RevivalMode = "wait",
  ) {
    this.autostart = new Autostart(this.baseUrl);
  }

  get baseUrl() {
    return this.credentials.url.replace(/\/$/, "");
  }

  /** Every answer goes by the version check: a server of another series is said once. */
  private seen(response: Response): Response {
    versionCheck.see(response);
    return response;
  }

  /** fetch, starting the local server again when it is down (lastro autostart), and saying so when it stays down. */
  private async send(url: string, init: RequestInit): Promise<Response> {
    try {
      return this.seen(await fetch(url, init));
    } catch (error) {
      if (!serverDown(error)) throw error;
      if (this.revival === "wait" && (await this.autostart.revive())) return this.seen(await fetch(url, init));
      if (this.revival === "kick" && this.autostart.kick()) throw new OfflineError(this.baseUrl, true);
      throw new OfflineError(this.baseUrl);
    }
  }

  /** One call to the API; with `timeoutMs`, a server that does not answer in time fails it with a TimeoutError. */
  async request<T>(method: string, path: string, body?: unknown, options: { timeoutMs?: number } = {}): Promise<T> {
    const res = await this.send(`${this.baseUrl}/api/v1${path}`, {
      method,
      headers: { authorization: `Bearer ${this.credentials.token}`, ...(body !== undefined ? { "content-type": "application/json" } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      ...(options.timeoutMs ? { signal: AbortSignal.timeout(options.timeoutMs) } : {}),
    });
    // Anything but JSON is not the Lastro API answering (a page, a proxy): saying it worked would hide it.
    if (!(res.headers.get("content-type") ?? "").includes("application/json")) {
      throw new ApiError(res.status, "HTTP", `the server answered ${method} ${path} with ${res.headers.get("content-type") || "no content type"} (status ${res.status}), not the Lastro API: is the server up to date?`, null);
    }
    const data = (await res.json().catch(() => ({}))) as { error?: string; code?: string; details?: unknown };
    if (!res.ok) throw new ApiError(res.status, data.code ?? "HTTP", data.error ?? res.statusText, data.details);
    return data as T;
  }

  async upload<T>(path: string, form: FormData): Promise<T> {
    const res = await this.send(`${this.baseUrl}/api/v1${path}`, { method: "POST", headers: { authorization: `Bearer ${this.credentials.token}` }, body: form });
    const data = (await res.json().catch(() => ({}))) as { error?: string; code?: string; details?: unknown };
    if (!res.ok) throw new ApiError(res.status, data.code ?? "HTTP", data.error ?? res.statusText, data.details);
    return data as T;
  }

  /** Raw bytes of a file the server generated (documents). */
  async download(path: string): Promise<Uint8Array> {
    const res = await this.send(`${this.baseUrl}/api/v1${path}`, { headers: { authorization: `Bearer ${this.credentials.token}` } });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
      throw new ApiError(res.status, data.code ?? "HTTP", data.error ?? res.statusText, null);
    }
    return new Uint8Array(await res.arrayBuffer());
  }

  get<T>(path: string) {
    return this.request<T>("GET", path);
  }

  post<T>(path: string, body: unknown = {}, options: { timeoutMs?: number } = {}) {
    return this.request<T>("POST", path, body, options);
  }

  patch<T>(path: string, body: unknown) {
    return this.request<T>("PATCH", path, body);
  }

  /** Raw call to the MCP endpoint, for the stdio bridge. */
  async mcp(project: string, message: unknown, session: string | null): Promise<{ status: number; body: string; session: string | null }> {
    const res = await this.send(`${this.baseUrl}/api/mcp?project=${encodeURIComponent(project)}`, {
      method: "POST",
      headers: { authorization: `Bearer ${this.credentials.token}`, "content-type": "application/json", ...(session ? { "mcp-session-id": session } : {}) },
      body: JSON.stringify(message),
    });
    return { status: res.status, body: await res.text(), session: res.headers.get("mcp-session-id") };
  }
}
