/**
 * The MCP versions this server speaks. Up to 2025-11-25 a session starts with `initialize`; from 2026-07-28 there
 * is no handshake: each request names its version in `_meta` and `server/discover` tells what the server speaks.
 */
export const MODERN_VERSIONS = ["2026-07-28"] as const;
export const LEGACY_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"] as const;
export const PROTOCOL_VERSIONS: readonly string[] = [...MODERN_VERSIONS, ...LEGACY_VERSIONS];
export const PROTOCOL_VERSION = MODERN_VERSIONS[0];

export const VERSION_META = "io.modelcontextprotocol/protocolVersion";
export const SERVER_INFO_META = "io.modelcontextprotocol/serverInfo";

/** JSON-RPC errors of the protocol. */
export const ERRORS = { parse: -32700, method: -32601, params: -32602, internal: -32603, headerMismatch: -32020, unsupportedVersion: -32022, legacyResourceNotFound: -32002 } as const;

/** Which era a request belongs to: modern when its `_meta` names a version, legacy otherwise. */
export type Era = { modern: true; version: string } | { modern: false };

export function eraOf(params: Record<string, unknown> | undefined): Era {
  const meta = params?._meta;
  const version = typeof meta === "object" && meta !== null ? (meta as Record<string, unknown>)[VERSION_META] : undefined;
  return typeof version === "string" ? { modern: true, version } : { modern: false };
}

export const speaksModern = (version: string) => (MODERN_VERSIONS as readonly string[]).includes(version);

/** The version of a legacy session: the client's when this server speaks it, else the newest legacy one. */
export function negotiate(requested: unknown): string {
  return typeof requested === "string" && (LEGACY_VERSIONS as readonly string[]).includes(requested) ? requested : LEGACY_VERSIONS[0];
}

/** A request over HTTP may name its version (MCP-Protocol-Version); one this server does not speak is refused. */
export const speaks = (header: string | null) => header === null || PROTOCOL_VERSIONS.includes(header);
