import { SOURCE_RECEIPTS } from './specs.mjs';
import { assertNonEmptyString, createId, nowIso } from './utils.mjs';

export function writeReceipt(engine, {
  agentId,
  intent,
  status,
  result = null,
  reason = null,
} = {}) {
  assertNonEmptyString(agentId, 'agentId');
  assertNonEmptyString(status, 'status');

  const record = {
    id: createId('receipt'),
    type: 'receipt',
    intent_id: intent?.id ?? null,
    capability: intent?.capability ?? null,
    from: agentId,
    intent_from: intent?.from ?? null,
    status,
    result,
    reason,
    created_at: nowIso(),
  };
  engine.ingest(SOURCE_RECEIPTS, record);
  return record;
}

export function readReceipts(engine, { since = null, limit = null } = {}) {
  let records = engine.readSource(SOURCE_RECEIPTS) ?? [];
  if (since) {
    const sinceMs = Date.parse(since);
    if (!Number.isNaN(sinceMs)) {
      records = records.filter(record => Date.parse(record.created_at) > sinceMs);
    }
  }
  records = records.sort((a, b) => String(b.created_at ?? '').localeCompare(String(a.created_at ?? '')));
  if (limit && records.length > limit) return records.slice(0, Number(limit));
  return records;
}
