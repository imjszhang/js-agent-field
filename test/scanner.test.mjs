import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { afterEach, describe, expect, it } from 'vitest';
import { AgentField } from '../src/index.mjs';

const tempDirs = [];

function tempFieldPath() {
  const dir = mkdtempSync(join(tmpdir(), 'js-agent-field-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length) {
    rmSync(tempDirs.pop(), { recursive: true, force: true });
  }
});

describe('scanner', () => {
  it('filters facts by subscriptions and intents by capabilities', () => {
    const fieldPath = tempFieldPath();
    const alpha = new AgentField({
      fieldPath,
      agentId: 'alpha',
      manifest: {
        id: 'alpha',
        publishes: ['topic-a', 'topic-b'],
      },
    });
    const beta = new AgentField({
      fieldPath,
      agentId: 'beta',
      manifest: {
        id: 'beta',
        subscribes: ['topic-a'],
        capabilities: ['do-beta'],
      },
    });

    alpha.publishFact('topic-a', { keep: true });
    alpha.publishFact('topic-b', { keep: false });
    alpha.postIntent('do-beta', { keep: true });
    alpha.postIntent('do-gamma', { keep: false });

    const scan = beta.scan();

    expect(scan.facts.map(fact => fact.topic)).toEqual(['topic-a']);
    expect(scan.intents.map(intent => intent.capability)).toEqual(['do-beta']);
  });

  it('does not return self-authored facts or intents', () => {
    const fieldPath = tempFieldPath();
    const agent = new AgentField({
      fieldPath,
      agentId: 'solo',
      manifest: {
        id: 'solo',
        subscribes: ['topic'],
        capabilities: ['task'],
      },
    });

    agent.publishFact('topic', { self: true });
    agent.postIntent('task', { self: true });

    const scan = agent.scan();

    expect(scan.facts).toHaveLength(0);
    expect(scan.intents).toHaveLength(0);
  });
});
