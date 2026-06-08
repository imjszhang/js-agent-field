import { existsSync, mkdtempSync, rmSync } from 'node:fs';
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

describe('intent lifecycle', () => {
  it('posts, claims, completes, and records a receipt', () => {
    const fieldPath = tempFieldPath();
    const requester = new AgentField({
      fieldPath,
      agentId: 'evolution',
      manifest: { id: 'evolution', publishes: ['strategy-update'] },
    });
    const worker = new AgentField({
      fieldPath,
      agentId: 'moltbook',
      manifest: { id: 'moltbook', capabilities: ['content-strategy-update'] },
    });

    const intent = requester.postIntent('content-strategy-update', { recommendation: 'post deeper JS notes' });
    const scan = worker.scan();
    const claimed = worker.claimIntent(scan.intents[0].id);
    const finished = worker.completeIntent(claimed.id, { applied: true });

    expect(intent.status).toBe('pending');
    expect(scan.intents).toHaveLength(1);
    expect(claimed.claimed_by).toBe('moltbook');
    expect(finished.status).toBe('completed');
    expect(existsSync(join(fieldPath, 'intents', 'done', `${intent.id}.json`))).toBe(true);
    expect(worker.readReceipts()).toHaveLength(1);
    expect(worker.readReceipts()[0].status).toBe('completed');
  });

  it('does not let another agent complete a claimed intent', () => {
    const fieldPath = tempFieldPath();
    const requester = new AgentField({
      fieldPath,
      agentId: 'requester',
      manifest: { id: 'requester' },
    });
    const worker = new AgentField({
      fieldPath,
      agentId: 'worker',
      manifest: { id: 'worker', capabilities: ['task'] },
    });
    const intruder = new AgentField({
      fieldPath,
      agentId: 'intruder',
      manifest: { id: 'intruder', capabilities: ['task'] },
    });

    const intent = requester.postIntent('task', { value: 1 });
    worker.claimIntent(intent.id);

    expect(intruder.completeIntent(intent.id, { applied: false })).toBeNull();
    expect(worker.completeIntent(intent.id, { applied: true })?.status).toBe('completed');
  });

  it('does not claim intents outside the agent capabilities', () => {
    const fieldPath = tempFieldPath();
    const requester = new AgentField({
      fieldPath,
      agentId: 'requester',
      manifest: { id: 'requester' },
    });
    const worker = new AgentField({
      fieldPath,
      agentId: 'worker',
      manifest: { id: 'worker', capabilities: ['allowed-task'] },
    });

    const intent = requester.postIntent('blocked-task', { value: 1 });

    expect(worker.claimIntent(intent.id)).toBeNull();
    expect(worker.scan().intents).toHaveLength(0);
  });
});
