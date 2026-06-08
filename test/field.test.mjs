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

describe('AgentField', () => {
  it('publishes facts and scans subscribed topics', () => {
    const fieldPath = tempFieldPath();
    const producer = new AgentField({
      fieldPath,
      agentId: 'producer',
      manifest: {
        id: 'producer',
        publishes: ['x-analytics'],
      },
    });
    const consumer = new AgentField({
      fieldPath,
      agentId: 'consumer',
      manifest: {
        id: 'consumer',
        subscribes: ['x-analytics'],
      },
    });

    const fact = producer.publishFact('x-analytics', { engagement_rate: 0.12 }, { confidence: 0.8 });
    const scan = consumer.scan();

    expect(fact.topic).toBe('x-analytics');
    expect(scan.facts).toHaveLength(1);
    expect(scan.facts[0].payload.engagement_rate).toBe(0.12);
    expect(scan.facts[0].from).toBe('producer');
  });

  it('registers and lists manifests', () => {
    const fieldPath = tempFieldPath();
    const field = new AgentField({
      fieldPath,
      agentId: 'moltbook',
      manifest: {
        id: 'moltbook',
        version: '9.0.0',
        capabilities: ['content-strategy-update'],
      },
    });

    expect(field.getManifest().id).toBe('moltbook');
    expect(field.getManifests()).toHaveLength(1);
    expect(field.findAgentsWithCapability('content-strategy-update')[0].id).toBe('moltbook');
  });
});
