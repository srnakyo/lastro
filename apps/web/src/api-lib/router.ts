import type { VerifiedToken } from "@lastro/core";

export interface ApiContext {
  token: VerifiedToken;
  params: Record<string, string>;
  query: URLSearchParams;
  request: Request;
}

/** What a route that needs no token gets: only `lastro login` asking for a browser authorization. */
export type PublicContext = Omit<ApiContext, "token">;

type Handler<C> = (ctx: C) => Promise<unknown>;

interface Route<C> {
  method: string;
  path: string;
  pattern: RegExp;
  names: string[];
  handler: Handler<C>;
}

/** A tiny router for /api/v1: "GET /projects/:key/requirements/:code". */
export class ApiRouter<C = ApiContext> {
  /** Starts with no route: `on` adds each one. */
  constructor(private readonly routes: Route<C>[] = []) {}

  on(method: string, path: string, handler: Handler<C>): this {
    const names: string[] = [];
    const pattern = new RegExp(`^${path.replace(/:([a-zA-Z]+)/g, (_m, name: string) => (names.push(name), "([^/]+)"))}$`);
    this.routes.push({ method, path, pattern, names, handler });
    return this;
  }

  /** Every route as written ("GET /projects/:key"), for the OpenAPI document. */
  list(): { method: string; path: string }[] {
    return this.routes.map(({ method, path }) => ({ method, path }));
  }

  /** Every HTTP method a route answers: the web route that forwards /api/v1 must accept each of them. */
  methods(): string[] {
    return [...new Set(this.routes.map((r) => r.method))].sort();
  }

  match(method: string, path: string): { handler: Handler<C>; params: Record<string, string> } | null {
    for (const route of this.routes) {
      const m = route.method === method ? route.pattern.exec(path) : null;
      if (m) return { handler: route.handler, params: Object.fromEntries(route.names.map((n, i) => [n, decodeURIComponent(m[i + 1] ?? "")])) };
    }
    return null;
  }
}
