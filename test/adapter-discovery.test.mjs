import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { afterEach, describe, expect, it } from 'vitest';
import {
  AgentField,
  createFromProjectDir,
  createNoopFieldPort,
  discoverFieldPath,
} from '../src/index.mjs';

const tempDirs = [];

function tempRoot() {
  const dir = mkdtempSync(join(tmpdir(), 'js-agent-field-root-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  delete process.env.AGENT_FIELD_PATH;
  while (tempDirs.length) {
    rmSync(tempDirs.pop(), { recursive: true, force: true });
  }
});

describe('local project adapter and discovery', () => {
  it('discovers the parent shared field instead of the project-local config directory', () => {
    const root = tempRoot();
    const sharedField = join(root, '.agent-field');
    const projectDir = join(root, 'agent-a');
    const localConfig = join(projectDir, '.agent-field');
    mkdirSync(sharedField, { recursive: true });
    mkdirSync(localConfig, { recursive: true });

    expect(discoverFieldPath(projectDir)).toBe(sharedField);
  });

  it('creates an AgentField from project-local manifest', () => {
    const root = tempRoot();
    mkdirSync(join(root, '.agent-field'), { recursive: true });
    const projectDir = join(root, 'moltbook');
    const localConfig = join(projectDir, '.agent-field');
    mkdirSync(localConfig, { recursive: true });
    writeFileSync(join(localConfig, 'manifest.json'), JSON.stringify({
      id: 'moltbook',
      capabilities: ['content-strategy-update'],
      publishes: ['x-analytics'],
    }));

    const field = createFromProjectDir(projectDir);

    expect(field.agentId).toBe('moltbook');
    expect(field.fieldPath).toBe(join(root, '.agent-field'));
    expect(field.getManifest().capabilities).toEqual(['content-strategy-update']);
  });

  it('lets AgentField load manifestPath directly', () => {
    const root = tempRoot();
    const fieldPath = join(root, '.agent-field');
    const manifestPath = join(root, 'manifest.json');
    mkdirSync(fieldPath, { recursive: true });
    writeFileSync(manifestPath, JSON.stringify({ id: 'evolution', subscribes: ['x-analytics'] }));

    const field = new AgentField({ fieldPath, manifestPath });

    expect(field.agentId).toBe('evolution');
    expect(field.manifest.subscribes).toEqual(['x-analytics']);
  });

  it('provides a noop port with empty operations', () => {
    const noop = createNoopFieldPort();

    expect(noop.isActive).toBe(false);
    expect(noop.publishFact('x', {})).toBeNull();
    expect(noop.scan().facts).toEqual([]);
    expect(noop.readReceipts()).toEqual([]);
  });
});
