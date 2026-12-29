// Answers one POST /mcp request across the handshake and stateless (2026-07-28) MCP revisions.
import type { IncomingHttpHeaders } from 'node:http';
import type { MapProvider } from '../src/app/maps/map-provider.ts';
import { isStatelessMcp, MCP_REVISION, refuseStatelessMcp } from './mcp-revision.ts';
import {
  callTool,
  handleMcpMessage,
  MCP_TOOLS,
  SERVER_INFO,
  type McpWriteOptions,
  type RpcRequest,
} from './mcp.ts';
import type { PlaceStore } from './store.ts';

/** Answers one POST /mcp in the revision it speaks: with the handshake (2025-06-18 and older) or without (2026-07-28). */
export async function answerMcpRequest(
  message: unknown,
  headers: IncomingHttpHeaders,
  store: PlaceStore,
  maps?: MapProvider,
  options: McpWriteOptions = {},
): Promise<{ status: number; reply?: unknown }> {
  const { id, method } = (message ?? {}) as RpcRequest;
  if (id === undefined || !isStatelessMcp(message, headers)) {
    const reply = await handleMcpMessage(message, store, maps, options);
    return { status: reply === undefined ? 202 : 200, reply };
  }
  const envelope = { jsonrpc: '2.0', id };
  const refusal = refuseStatelessMcp(message, headers);
  if (refusal) return { status: 400, reply: { ...envelope, error: refusal } };

  const about = {
    resultType: 'complete',
    _meta: { 'io.modelcontextprotocol/serverInfo': SERVER_INFO },
  };
  const uncached = { ttlMs: 0, cacheScope: 'private' };
  switch (method) {
    case 'server/discover': {
      const result = { supportedVersions: [MCP_REVISION], capabilities: { tools: {} } };
      return { status: 200, reply: { ...envelope, result: { ...result, ...uncached, ...about } } };
    }
    case 'tools/list': {
      const result = { tools: MCP_TOOLS, ...uncached, ...about };
      return { status: 200, reply: { ...envelope, result } };
    }
    case 'tools/call': {
      const result = await callTool(store, maps, options, (message as RpcRequest).params);
      const body = 'code' in result ? { error: result } : { result: { ...result, ...about } };
      return { status: 200, reply: { ...envelope, ...body } };
    }
    default: {
      const error = { code: -32601, message: `unknown method ${String(method)}` };
      return { status: 404, reply: { ...envelope, error } };
    }
  }
}
