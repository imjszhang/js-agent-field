import { createFactStorageEngine } from './specs.mjs';
import {
  assertNonEmptyString,
  compareByCreatedAtDesc,
  createId,
  nowIso,
} from './utils.mjs';

export function publishFact({
  fieldPath,
  agentId,
  topic,
  payload,
  confidence = null,
  context = null,
  timezone,
  retentionDays,
  logger,
} = {}) {
  assertNonEmptyString(fieldPath, 'fieldPath');
  assertNonEmptyString(agentId, 'agentId');
  assertNonEmptyString(topic, 'topic');

  const record = {
    id: createId('fact'),
    type: 'fact',
    topic,
    from: agentId,
    payload: payload ?? null,
    confidence,
    context,
    created_at: nowIso(),
  };

  const { engine, sourceName } = createFactStorageEngine({
    fieldPath,
    topic,
    timezone,
    retentionDays,
    logger,
  });
  engine.ingest(sourceName, record);
  return record;
}

export function readFacts({
  fieldPath,
  topic,
  since = null,
  from = null,
  limit = null,
  days = 3,
  timezone,
  logger,
} = {}) {
  assertNonEmptyString(fieldPath, 'fieldPath');
  assertNonEmptyString(topic, 'topic');

  const { engine, sourceName } = createFactStorageEngine({
    fieldPath,
    topic,
    timezone,
    logger,
  });
  let records = engine.readSource(sourceName, { days }) ?? [];

  if (since) {
    const sinceMs = Date.parse(since);
    if (!Number.isNaN(sinceMs)) {
      records = records.filter(record => Date.parse(record.created_at) > sinceMs);
    }
  }
  if (from) {
    records = records.filter(record => record.from === from);
  }

  records = records.sort(compareByCreatedAtDesc);
  if (limit && records.length > limit) {
    return records.slice(0, Number(limit));
  }
  return records;
}
