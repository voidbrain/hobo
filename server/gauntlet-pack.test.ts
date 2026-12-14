import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { MCP_TOOLS } from './mcp.ts';

// F-011-T03: the Gauntlet pack cannot drift from mcp.ts. Every tool a case names, in its prompt or its expected
// call, is registered, with arguments the tool takes.

const PACK = new URL('../evals/gauntlet/hobo-v1.json', import.meta.url);

type Case = { id: string; messages: { content: string }[]; expected?: { value?: unknown } };
type Tool = { args: Set<string>; required: string[] };

const registered = new Map<string, Tool>(
  MCP_TOOLS.map((tool) => [
    tool.name,
    {
      args: new Set(Object.keys(tool.inputSchema.properties)),
      required: (tool.inputSchema as { required?: string[] }).required ?? [],
    },
  ]),
);

/** Each `<tool>(<arg>?, …)` a prompt lists and each expected `{tool, arguments}`, as `[tool, args, expected]`. */
function namedCalls(c: Case): [string, string[], boolean][] {
  const calls: [string, string[], boolean][] = [];
  for (const m of c.messages)
    for (const [, tool, args] of m.content.matchAll(/\b([a-z]+_[a-z_]+)\(([^)]*)\)/g))
      calls.push([
        tool!,
        args!
          .split(',')
          .map((a) => a.trim().replace(/\?$/, ''))
          .filter(Boolean),
        false,
      ]);
  const value = c.expected?.value as { tool?: string; arguments?: object } | undefined;
  if (value?.tool) calls.push([value.tool, Object.keys(value.arguments ?? {}), true]);
  return calls;
}

function drift(cases: Case[]): string[] {
  const problems: string[] = [];
  for (const c of cases)
    for (const [tool, args, expected] of namedCalls(c)) {
      const known = registered.get(tool);
      if (!known) {
        problems.push(`${c.id}: ${tool} is not registered`);
        continue;
      }
      for (const arg of args)
        if (!known.args.has(arg)) problems.push(`${c.id}: ${tool} takes no ${arg}`);
      // An expected call is the one a model should make: it carries every required argument.
      if (expected)
        for (const arg of known.required)
          if (!args.includes(arg)) problems.push(`${c.id}: ${tool} needs ${arg}`);
    }
  return problems;
}

test('every tool and argument the hobo-v1 pack names is registered in mcp.ts', () => {
  const pack = JSON.parse(readFileSync(PACK, 'utf8')) as { cases: Case[] };
  assert.ok(pack.cases.length > 0);
  assert.deepEqual(drift(pack.cases), []);
});

test('a case naming an unknown tool or argument is caught', () => {
  const bad: Case = {
    id: 'bad',
    messages: [{ content: 'Tools: list_places(), add_stop(trip, place). Add it.' }],
    expected: { value: { action: 'use-tool', tool: 'trip_totals', arguments: { hours: 2 } } },
  };
  assert.deepEqual(drift([bad]), [
    'bad: add_stop is not registered',
    'bad: trip_totals takes no hours',
    'bad: trip_totals needs trip',
  ]);
});
