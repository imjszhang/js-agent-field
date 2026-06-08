import { SOURCE_MANIFESTS } from './specs.mjs';
import { assertNonEmptyString, ensureArray, nowIso } from './utils.mjs';

export function normalizeManifest(agentId, manifest = {}) {
  const id = assertNonEmptyString(manifest.id ?? agentId, 'manifest.id');
  if (id !== agentId) {
    throw new TypeError(`manifest.id '${id}' does not match agentId '${agentId}'`);
  }

  return {
    id,
    name: id,
    version: manifest.version ?? '0.0.0',
    description: manifest.description ?? '',
    capabilities: normalizeStringList(manifest.capabilities, 'manifest.capabilities'),
    publishes: normalizeStringList(manifest.publishes, 'manifest.publishes'),
    subscribes: normalizeStringList(manifest.subscribes, 'manifest.subscribes'),
    schedule: manifest.schedule ?? null,
    metadata: manifest.metadata ?? {},
    updated_at: nowIso(),
  };
}

export function registerManifest(engine, agentId, manifest = {}) {
  const normalized = normalizeManifest(agentId, manifest);
  engine.ingest(SOURCE_MANIFESTS, normalized);
  return normalized;
}

export function readManifest(engine, agentId) {
  assertNonEmptyString(agentId, 'agentId');
  return engine.readSource(SOURCE_MANIFESTS, { name: agentId });
}

export function listManifests(engine) {
  return engine.readSource(SOURCE_MANIFESTS) ?? [];
}

export function findAgentsWithCapability(engine, capability) {
  assertNonEmptyString(capability, 'capability');
  return listManifests(engine).filter(manifest =>
    Array.isArray(manifest.capabilities) && manifest.capabilities.includes(capability),
  );
}

function normalizeStringList(value, label) {
  return ensureArray(value).map(item => assertNonEmptyString(item, label));
}
