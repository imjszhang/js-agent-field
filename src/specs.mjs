import { DataSourceRegistry, DataSourceSpec, StorageEngine } from 'js-intel-store';
import { safeSegment } from './utils.mjs';

export const SOURCE_MANIFESTS = 'manifests';
export const SOURCE_RECEIPTS = 'receipts';

export function createRegistry() {
  return new DataSourceRegistry().registerAll([
    new DataSourceSpec({
      name: SOURCE_MANIFESTS,
      description: 'Agent capability manifests, one JSON document per agent.',
      storageType: 'entity_json',
      subdir: 'manifests',
    }),
    new DataSourceSpec({
      name: SOURCE_RECEIPTS,
      description: 'Intent execution receipts appended as JSONL.',
      storageType: 'append_jsonl',
      subdir: 'receipts',
      filename: 'receipts.jsonl',
    }),
  ]);
}

export function createStorageEngine({ fieldPath, timezone = 'UTC', logger } = {}) {
  return new StorageEngine({
    baseDir: fieldPath,
    registry: createRegistry(),
    timezone,
    logger,
  });
}

export function createFactStorageEngine({
  fieldPath,
  topic,
  timezone = 'UTC',
  retentionDays = null,
  logger,
} = {}) {
  const safeTopic = safeSegment(topic);
  const sourceName = factSourceName(topic);
  const registry = new DataSourceRegistry().register(
    new DataSourceSpec({
      name: sourceName,
      description: `Facts published to topic '${topic}'.`,
      storageType: 'daily_jsonl',
      subdir: `facts/${safeTopic}`,
      retentionDays,
      dedupKey: 'id',
    }),
  );
  const engine = new StorageEngine({
    baseDir: fieldPath,
    registry,
    timezone,
    logger,
  });
  return { engine, sourceName, safeTopic };
}

export function factSourceName(topic) {
  return `facts_${safeSegment(topic)}`;
}
