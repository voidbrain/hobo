import type { IncomingHttpHeaders } from 'node:http';

// MCP revision 2026-07-28 (F-039-T06): no handshake; every request says its revision and what its client can do,
// in `_meta` and in headers that must agree with the body.
export const MCP_REVISION = '2026-07-28';

const VERSION_KEY = 'io.modelcontextprotocol/protocolVersion';
const CLIENT_KEY = 'io.modelcontextprotocol/clientInfo';
const CAPABILITIES_KEY = 'io.modelcontextprotocol/clientCapabilities';

const INVALID_PARAMS = -32602;
const HEADER_MISMATCH = -32020;
const UNSUPPORTED_VERSION = -32022;

export interface McpRefusal {
  code: number;
  message: string;
  data?: unknown;
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

const metaOf = (message: unknown) => asRecord(asRecord(asRecord(message)?.['params'])?.['_meta']);

/** One header as text; a repeated one is joined, so it never equals a single value. */
const header = (headers: IncomingHttpHeaders, name: string) => headers[name]?.toString();

/** True when the request speaks 2026-07-28 or later: its `_meta` names a revision, or its header a new one. */
export function isStatelessMcp(message: unknown, headers: IncomingHttpHeaders): boolean {
  const version = header(headers, 'mcp-protocol-version') ?? '';
  return (
    metaOf(message)?.[VERSION_KEY] !== undefined ||
    (/^\d{4}-\d{2}-\d{2}$/.test(version) && version >= MCP_REVISION)
  );
}

/** `Mcp-Name` as sent, or decoded from `=?base64?…?=`. */
function decodeName(value: string | undefined): string | undefined {
  const encoded = /^=\?base64\?(.*)\?=$/.exec(value ?? '');
  return encoded ? Buffer.from(encoded[1]!, 'base64').toString('utf8') : value;
}

/** Why a 2026-07-28 request cannot be answered (HTTP 400), or undefined when it can. */
export function refuseStatelessMcp(
  message: unknown,
  headers: IncomingHttpHeaders,
): McpRefusal | undefined {
  const invalid = (key: string, problem: string): McpRefusal => ({
    code: INVALID_PARAMS,
    message: `params._meta: ${key} ${problem}`,
  });
  const mismatch = (name: string, body: string): McpRefusal => ({
    code: HEADER_MISMATCH,
    message: `the ${name} header must be the ${body} of the body`,
  });

  const meta = metaOf(message) ?? {};
  const version = meta[VERSION_KEY];
  if (typeof version !== 'string') return invalid(VERSION_KEY, 'is required, a string');
  if (header(headers, 'mcp-protocol-version') !== version)
    return mismatch('MCP-Protocol-Version', `_meta ${VERSION_KEY}`);
  if (version !== MCP_REVISION)
    return {
      code: UNSUPPORTED_VERSION,
      message: `unsupported protocol version ${version}`,
      data: { supported: [MCP_REVISION], requested: version },
    };
  if (!asRecord(meta[CAPABILITIES_KEY])) return invalid(CAPABILITIES_KEY, 'is required, an object');
  if (meta[CLIENT_KEY] !== undefined) {
    const client = asRecord(meta[CLIENT_KEY]);
    if (typeof client?.['name'] !== 'string' || typeof client['version'] !== 'string')
      return invalid(CLIENT_KEY, 'must have a name and a version');
  }

  const { method, params } = message as { method?: unknown; params?: unknown };
  if (header(headers, 'mcp-method') !== method) return mismatch('Mcp-Method', 'method');
  const name = asRecord(params)?.['name'];
  if (
    method === 'tools/call' &&
    typeof name === 'string' &&
    decodeName(header(headers, 'mcp-name')) !== name
  )
    return mismatch('Mcp-Name', 'params.name');
  return undefined;
}
