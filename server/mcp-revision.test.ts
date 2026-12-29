import { strict as assert } from 'node:assert';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { startServer, type RunningServer } from './app.ts';

const VERSION = '2026-07-28';
const VERSION_KEY = 'io.modelcontextprotocol/protocolVersion';
const CLIENT_KEY = 'io.modelcontextprotocol/clientInfo';
const CAPABILITIES_KEY = 'io.modelcontextprotocol/clientCapabilities';
const SERVER_META = {
  'io.modelcontextprotocol/serverInfo': { name: 'hobo', version: '0.1.0' },
};
const META = {
  [VERSION_KEY]: VERSION,
  [CLIENT_KEY]: { name: 'test-client', version: '1.0.0' },
  [CAPABILITIES_KEY]: {},
};

interface Reply {
  id: unknown;
  result?: Record<string, unknown>;
  error?: { code: number; message: string; data?: unknown };
}

// No request here is preceded by `initialize`, except in the last test: revision 2026-07-28 has no handshake.
describe('MCP endpoint, revision 2026-07-28 (F-039-T06)', () => {
  let dataDir: string;
  let server: RunningServer;

  const post = async (message: object, headers: Record<string, string>) => {
    const res = await fetch(`${server.url}/mcp`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify({ jsonrpc: '2.0', ...message }),
    });
    const body = await res.text();
    return { status: res.status, reply: (body ? JSON.parse(body) : undefined) as Reply };
  };
  const headersFor = (method: string, name?: string): Record<string, string> => ({
    'mcp-protocol-version': VERSION,
    'mcp-method': method,
    ...(name === undefined ? {} : { 'mcp-name': name }),
  });
  const list = (meta: unknown, headers = headersFor('tools/list')) =>
    post({ id: 7, method: 'tools/list', params: { _meta: meta } }, headers);
  const callListPlaces = (headers: Record<string, string>) =>
    post(
      {
        id: 7,
        method: 'tools/call',
        params: { name: 'list_places', arguments: {}, _meta: META },
      },
      headers,
    );
  const refused = (
    answer: { status: number; reply: Reply },
    status: number,
    code: number,
    label = 'the request',
  ) => {
    assert.equal(answer.status, status, label);
    assert.equal(answer.reply.id, 7, label);
    assert.equal(answer.reply.error?.code, code, label);
    assert.equal(answer.reply.result, undefined, label);
  };

  beforeEach(async () => {
    dataDir = join(mkdtempSync(join(tmpdir(), 'hobo-mcp-revision-')), 'data');
    server = await startServer({ host: '127.0.0.1', port: 0, dataDir });
  });
  afterEach(async () => {
    await server.close();
    rmSync(join(dataDir, '..'), { recursive: true, force: true });
  });

  it('answers server/discover with the revision, the capabilities and who it is', async () => {
    const { status, reply } = await post(
      { id: 1, method: 'server/discover', params: { _meta: META } },
      headersFor('server/discover'),
    );
    assert.equal(status, 200);
    assert.deepEqual(reply, {
      jsonrpc: '2.0',
      id: 1,
      result: {
        supportedVersions: [VERSION],
        capabilities: { tools: {} },
        resultType: 'complete',
        ttlMs: 0,
        cacheScope: 'private',
        _meta: SERVER_META,
      },
    });
  });

  it('lists the same tools as today, with the fields the revision requires', async () => {
    const today = await post({ id: 1, method: 'tools/list' }, {});
    const { status, reply } = await list(META);
    assert.equal(status, 200);
    assert.deepEqual(reply.result, {
      tools: today.reply.result?.['tools'],
      resultType: 'complete',
      ttlMs: 0,
      cacheScope: 'private',
      _meta: SERVER_META,
    });
  });

  it('calls a tool, its name given plain or in Base64', async () => {
    for (const name of ['list_places', '=?base64?bGlzdF9wbGFjZXM=?=']) {
      const { status, reply } = await callListPlaces(headersFor('tools/call', name));
      assert.equal(status, 200, name);
      assert.deepEqual(
        reply.result,
        {
          content: [{ type: 'text', text: '[]' }],
          resultType: 'complete',
          _meta: SERVER_META,
        },
        name,
      );
    }
  });

  it('refuses headers that are missing or disagree with the body', async () => {
    const call = headersFor('tools/call', 'list_places');
    const { 'mcp-protocol-version': _version, ...noVersion } = call;
    const { 'mcp-method': _method, ...noMethod } = call;
    const cases: [string, Record<string, string>][] = [
      ['no version', noVersion],
      ['another version', { ...call, 'mcp-protocol-version': '2025-06-18' }],
      ['no method', noMethod],
      ['another method', { ...call, 'mcp-method': 'tools/list' }],
      ['no name', headersFor('tools/call')],
      ['another name', { ...call, 'mcp-name': 'get_trip' }],
    ];
    for (const [label, headers] of cases)
      refused(await callListPlaces(headers), 400, -32020, label);
  });

  it('runs no write when the headers disagree with the body', async () => {
    const created = await fetch(`${server.url}/api/trips`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'Coast Weekend',
        startDate: '2026-09-05',
        endDate: '2026-09-05',
      }),
    });
    const trip = (await created.json()) as { id: string };
    const add = (name: string) =>
      post(
        {
          id: 7,
          method: 'tools/call',
          params: {
            name: 'hobo_add_place_to_trip',
            arguments: {
              tripId: trip.id,
              requestId: 'add-1',
              candidate: { name: 'Old Lighthouse', lat: 45.22, lon: 9.25 },
            },
            _meta: META,
          },
        },
        headersFor('tools/call', name),
      );
    const saved = async () =>
      ((await (await fetch(`${server.url}/api/places`)).json()) as unknown[]).length;

    refused(await add('list_places'), 400, -32020);
    assert.equal(await saved(), 0);

    const { status, reply } = await add('hobo_add_place_to_trip');
    assert.equal(status, 200);
    assert.equal(reply.result?.['isError'], undefined);
    assert.equal(await saved(), 1);
  });

  it('refuses a request without the details each one must carry', async () => {
    const { [VERSION_KEY]: _version, ...noVersion } = META;
    const { [CAPABILITIES_KEY]: _capabilities, ...noCapabilities } = META;
    const cases: [string, unknown][] = [
      ['no _meta', undefined],
      ['no version', noVersion],
      ['no capabilities', noCapabilities],
      ['capabilities not an object', { ...META, [CAPABILITIES_KEY]: [] }],
      ['client not an object', { ...META, [CLIENT_KEY]: 3 }],
      ['client without a version', { ...META, [CLIENT_KEY]: { name: 'test-client' } }],
    ];
    for (const [label, meta] of cases) refused(await list(meta), 400, -32602, label);
  });

  it('does not require the client to say who it is', async () => {
    const { [CLIENT_KEY]: _client, ...anonymous } = META;
    assert.equal((await list(anonymous)).status, 200);
  });

  it('names the revision it speaks when asked for another', async () => {
    for (const requested of ['2027-01-01', '2025-06-18']) {
      const answer = await list(
        { ...META, [VERSION_KEY]: requested },
        { ...headersFor('tools/list'), 'mcp-protocol-version': requested },
      );
      refused(answer, 400, -32022, requested);
      assert.deepEqual(answer.reply.error?.data, { supported: [VERSION], requested });
    }
  });

  it('answers 404 to a method the revision does not have, ping and initialize too', async () => {
    for (const method of ['ping', 'initialize', 'prompts/list']) {
      const answer = await post({ id: 7, method, params: { _meta: META } }, headersFor(method));
      refused(answer, 404, -32601, method);
    }
  });

  it('answers a tool that does not exist with an error, not a missing page', async () => {
    const answer = await post(
      { id: 7, method: 'tools/call', params: { name: 'no_such_tool', _meta: META } },
      headersFor('tools/call', 'no_such_tool'),
    );
    refused(answer, 200, -32602);
  });

  it('takes a notification without a reply', async () => {
    const { status, reply } = await post(
      { method: 'notifications/cancelled', params: { requestId: 1, _meta: META } },
      headersFor('notifications/cancelled'),
    );
    assert.equal(status, 202);
    assert.equal(reply, undefined);
  });

  it("still answers today's client, which names 2025-06-18 in the header after the handshake", async () => {
    const init = await post(
      {
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: '2025-06-18',
          capabilities: {},
          clientInfo: { name: 'test-client', version: '1.0.0' },
        },
      },
      {},
    );
    assert.equal(init.status, 200);
    assert.deepEqual(init.reply.result, {
      protocolVersion: '2025-06-18',
      capabilities: { tools: {} },
      serverInfo: { name: 'hobo', version: '0.1.0' },
    });

    const header = { 'mcp-protocol-version': '2025-06-18' };
    const tools = await post({ id: 2, method: 'tools/list' }, header);
    assert.deepEqual(Object.keys(tools.reply.result ?? {}), ['tools']);
    const called = await post(
      {
        id: 3,
        method: 'tools/call',
        params: { name: 'list_places', arguments: {}, _meta: { progressToken: 1 } },
      },
      header,
    );
    assert.deepEqual(called.reply.result, { content: [{ type: 'text', text: '[]' }] });
    assert.deepEqual((await post({ id: 4, method: 'ping' }, header)).reply.result, {});
  });
});
