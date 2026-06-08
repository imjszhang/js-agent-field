import { randomUUID } from 'node:crypto';
import { join } from 'node:path';

export function nowIso() {
  return new Date().toISOString();
}

export function createId(prefix = '') {
  const id = randomUUID();
  return prefix ? `${prefix}_${id}` : id;
}

export function assertNonEmptyString(value, name) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new TypeError(`${name} must be a non-empty string`);
  }
  return value.trim();
}

export function ensureArray(value) {
  if (value == null) return [];
  return Array.isArray(value) ? value : [value];
}

export function safeSegment(value) {
  return String(value)
    .trim()
    .replace(/[/\\]/g, '_')
    .replace(/\.\./g, '_')
    .replace(/\0/g, '')
    .replace(/\s+/g, '-')
    .replace(/[^a-zA-Z0-9._:-]/g, '_');
}

export function topicDir(fieldPath, topic) {
  return join(fieldPath, 'facts', safeSegment(topic));
}

export function intentDirs(fieldPath) {
  return {
    pending: join(fieldPath, 'intents', 'pending'),
    claimed: join(fieldPath, 'intents', 'claimed'),
    done: join(fieldPath, 'intents', 'done'),
  };
}

export function isExpired(record, at = Date.now()) {
  if (!record?.created_at || record.ttl_hours == null) return false;
  const created = Date.parse(record.created_at);
  if (Number.isNaN(created)) return false;
  return created + Number(record.ttl_hours) * 3600000 < at;
}

export function compareByCreatedAtDesc(a, b) {
  return String(b.created_at ?? '').localeCompare(String(a.created_at ?? ''));
}
