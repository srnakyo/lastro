import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { mkdtempSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ApiError, LastroClient, OfflineError } from "../../packages/cli/src/api/client";
import { isLocal } from "../../packages/cli/src/api/offline";
import { saveServerStart } from "../../packages/cli/src/config/credentials";

const TOKEN = "lst_test_token";
const saved = { ...process.env };
const servers: { stop: (force?: boolean) => void }[] = [];

beforeEach(() => {
  // The CLI's config and the started server's log go to a throwaway home, never the person's own.
  const home = mkdtempSync(join(tmpdir(), "lastro-client-"));
  process.env.XDG_CONFIG_HOME = join(home, "config");
  process.env.XDG_CACHE_HOME = join(home, "cache");
});

afterEach(() => {
  for (const s of servers.splice(0)) s.stop(true);
  process.env = { ...saved };
});

/** A port nothing listens on: taken from the system, then let go. */
async function freePort(): Promise<number> {
  return new Promise((resolve) => {
    const probe = createServer().listen(0, "127.0.0.1", () => {
      const address = probe.address();
      probe.close(() => resolve(typeof address === "object" && address ? address.port : 0));
    });
  });
}

/** A stand-in for the Lastro API: echoes what it got, answers errors and a page that is not the API. */
function fakeApi() {
  const server = Bun.serve({
    port: 0,
    async fetch(req) {
      const url = new URL(req.url);
      const auth = req.headers.get("authorization");
      // A proxy in front of the server failing: a status and no JSON to read.
      if (url.pathname.endsWith("/broken")) return new Response("{not json", { status: 502, statusText: "Bad Gateway", headers: { "content-type": "application/json" } });
      if (url.pathname === "/api/v1/page") return new Response("<html></html>", { headers: { "content-type": "text/html" } });
      if (url.pathname === "/api/v1/missing") return Response.json({ error: "REQ-ZZZZZ not found", code: "NOT_FOUND", details: { code: "REQ-ZZZZZ" } }, { status: 404 });
      if (url.pathname === "/api/v1/files/doc.pdf") return new Response(new Uint8Array([37, 80, 68, 70]));
      if (url.pathname === "/api/v1/files/none.pdf") return Response.json({ error: "no such document", code: "NOT_FOUND" }, { status: 404 });
      if (url.pathname === "/api/v1/upload") {
        const form = await req.formData();
        const file = form.get("file");
        return file instanceof File ? Response.json({ name: file.name, auth }) : Response.json({ error: "no file", code: "VALIDATION" }, { status: 400 });
      }
      if (url.pathname === "/api/mcp") return new Response(await req.text(), { headers: { "mcp-session-id": "s-2", "content-type": "application/json" } });
      const body = req.method === "GET" ? null : await req.json();
      return Response.json({ method: req.method, path: url.pathname, auth, body });
    },
  });
  servers.push(server);
  return `http://localhost:${server.port}`;
}

describe("the CLI's client of the Lastro API", () => {
  it("sends the token, reads JSON, and names the server's error with its code", async () => {
    const client = new LastroClient({ url: `${fakeApi()}/`, token: TOKEN }, "off");
    expect(await client.get("/projects")).toEqual({ method: "GET", path: "/api/v1/projects", auth: `Bearer ${TOKEN}`, body: null });
    expect(await client.post("/runs", { a: 1 })).toMatchObject({ method: "POST", body: { a: 1 } });
    expect(await client.patch("/requirements/REQ-AAAAA", { title: "x" })).toMatchObject({ method: "PATCH", body: { title: "x" } });
    const missing = await client.get("/missing").catch((e: unknown) => e);
    expect(missing).toBeInstanceOf(ApiError);
    expect(missing).toMatchObject({ status: 404, code: "NOT_FOUND", message: "REQ-ZZZZZ not found", details: { code: "REQ-ZZZZZ" } });
  });

  it("refuses an answer that is not the Lastro API, instead of saying it worked", async () => {
    const client = new LastroClient({ url: fakeApi(), token: TOKEN }, "off");
    await expect(client.get("/page")).rejects.toMatchObject({ code: "HTTP", message: expect.stringContaining("text/html") });
    // A failure with a body that does not parse still says what failed.
    const gateway = { status: 502, code: "HTTP", message: "Bad Gateway" };
    await expect(client.get("/broken")).rejects.toMatchObject(gateway);
    await expect(client.upload("/broken", new FormData())).rejects.toMatchObject(gateway);
    await expect(client.download("/files/broken")).rejects.toMatchObject(gateway);
  });

  it("uploads a file, downloads a document, and passes MCP messages with their session", async () => {
    const client = new LastroClient({ url: fakeApi(), token: TOKEN }, "off");
    const form = new FormData();
    form.append("file", new File(["brief"], "brief.md"));
    expect(await client.upload("/upload", form)).toEqual({ name: "brief.md", auth: `Bearer ${TOKEN}` });
    await expect(client.upload("/upload", new FormData())).rejects.toMatchObject({ status: 400, code: "VALIDATION" });
    expect([...(await client.download("/files/doc.pdf"))]).toEqual([37, 80, 68, 70]);
    await expect(client.download("/files/none.pdf")).rejects.toMatchObject({ status: 404, code: "NOT_FOUND", message: "no such document" });
    expect(await client.mcp("shop", { jsonrpc: "2.0", id: 1 }, "s-1")).toEqual({ status: 200, body: '{"jsonrpc":"2.0","id":1}', session: "s-2" });
  });
});

describe("a Lastro server that does not answer (REQ-W0RK4 AC-3)", () => {
  it("says the server is down, and how to have the CLI start a local one", async () => {
    const url = `http://localhost:${await freePort()}`;
    const down = await new LastroClient({ url, token: TOKEN }, "off").get("/projects").catch((e: unknown) => e);
    expect(down).toBeInstanceOf(OfflineError);
    expect((down as Error).message).toContain("lastro autostart");
    // Nothing told the CLI how to start it: a hook only learns it is down.
    await expect(new LastroClient({ url, token: TOKEN }, "kick").get("/projects")).rejects.toMatchObject({ code: "OFFLINE", starting: false });
  });

  it("starts the local server it was told how to start, waits for it and sends the call again", async () => {
    const port = await freePort();
    const url = `http://localhost:${port}`;
    const server = `Bun.serve({ port: ${port}, fetch: () => Response.json({ up: true }) }); setTimeout(() => process.exit(0), 8000)`;
    saveServerStart(url, { command: `${process.execPath} -e '${server}'`, cwd: tmpdir() });
    expect(await new LastroClient({ url, token: TOKEN }, "wait").get("/projects")).toEqual({ up: true });
  }, 30_000);

  it("only starts it from a hook, saying so, and starts it once per process", async () => {
    const port = await freePort();
    const url = `http://localhost:${port}`;
    saveServerStart(url, { command: "true", cwd: tmpdir() });
    const client = new LastroClient({ url, token: TOKEN }, "kick");
    await expect(client.get("/projects")).rejects.toMatchObject({ code: "OFFLINE", starting: true, message: expect.stringContaining("it is starting") });
    await expect(client.get("/projects")).rejects.toMatchObject({ code: "OFFLINE", starting: false });
  });

  it("never starts a server on another machine, and reads only real URLs as local", async () => {
    expect(isLocal("http://127.0.0.1:4317")).toBe(true);
    expect(isLocal("https://lastro.example.com")).toBe(false);
    expect(isLocal("not a url")).toBe(false);
  });
});
