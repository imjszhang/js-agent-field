import { existsSync, readdirSync, renameSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { atomicWriteJson, ensureDir, readJson } from 'js-intel-store';
import {
  assertNonEmptyString,
  compareByCreatedAtDesc,
  createId,
  intentDirs,
  isExpired,
  nowIso,
} from './utils.mjs';

export function postIntent({
  fieldPath,
  agentId,
  capability,
  payload,
  priority = 'normal',
  ttlHours = 24,
  context = null,
} = {}) {
  assertNonEmptyString(fieldPath, 'fieldPath');
  assertNonEmptyString(agentId, 'agentId');
  assertNonEmptyString(capability, 'capability');

  const dirs = intentDirs(fieldPath);
  ensureDir(dirs.pending);

  const record = {
    id: createId('intent'),
    type: 'intent',
    capability,
    from: agentId,
    payload: payload ?? null,
    priority,
    ttl_hours: ttlHours,
    context,
    status: 'pending',
    created_at: nowIso(),
    updated_at: nowIso(),
  };
  atomicWriteJson(join(dirs.pending, `${record.id}.json`), record);
  return record;
}

export function listPendingIntents({ fieldPath, capabilities = null } = {}) {
  assertNonEmptyString(fieldPath, 'fieldPath');
  const dirs = intentDirs(fieldPath);
  ensureDir(dirs.pending);
  const capabilitySet = capabilities ? new Set(capabilities) : null;

  return readdirSync(dirs.pending)
    .filter(name => name.endsWith('.json'))
    .map(name => readJson(join(dirs.pending, name)))
    .filter(Boolean)
    .filter(intent => !isExpired(intent))
    .filter(intent => !capabilitySet || capabilitySet.has(intent.capability))
    .sort(compareByCreatedAtDesc);
}

export function claimIntent({ fieldPath, agentId, intentId } = {}) {
  assertNonEmptyString(fieldPath, 'fieldPath');
  assertNonEmptyString(agentId, 'agentId');
  assertNonEmptyString(intentId, 'intentId');

  const dirs = intentDirs(fieldPath);
  ensureDir(dirs.pending);
  ensureDir(dirs.claimed);

  const pendingPath = join(dirs.pending, `${intentId}.json`);
  const claimedPath = join(dirs.claimed, `${intentId}.json`);
  const intent = readJson(pendingPath);
  if (!intent || isExpired(intent)) return null;

  const claimed = {
    ...intent,
    status: 'claimed',
    claimed_by: agentId,
    claimed_at: nowIso(),
    updated_at: nowIso(),
  };
  const claimTempPath = `${claimedPath}.${agentId}.tmp`;
  atomicWriteJson(claimTempPath, claimed);

  try {
    renameSync(pendingPath, claimedPath);
  } catch {
    try { unlinkSync(claimTempPath); } catch { /* ignore */ }
    return null;
  }

  try {
    renameSync(claimTempPath, claimedPath);
  } catch {
    atomicWriteJson(claimedPath, claimed);
  }
  return claimed;
}

export function completeIntent({ fieldPath, agentId, intentId, result = null } = {}) {
  return finishIntent({ fieldPath, agentId, intentId, status: 'completed', result });
}

export function rejectIntent({ fieldPath, agentId, intentId, reason } = {}) {
  return finishIntent({ fieldPath, agentId, intentId, status: 'rejected', reason: reason ?? null });
}

export function readClaimedIntent({ fieldPath, intentId } = {}) {
  assertNonEmptyString(fieldPath, 'fieldPath');
  assertNonEmptyString(intentId, 'intentId');
  const dirs = intentDirs(fieldPath);
  return readJson(join(dirs.claimed, `${intentId}.json`));
}

function finishIntent({ fieldPath, agentId, intentId, status, result = null, reason = null }) {
  assertNonEmptyString(fieldPath, 'fieldPath');
  assertNonEmptyString(agentId, 'agentId');
  assertNonEmptyString(intentId, 'intentId');

  const dirs = intentDirs(fieldPath);
  ensureDir(dirs.claimed);
  ensureDir(dirs.done);

  const claimedPath = join(dirs.claimed, `${intentId}.json`);
  const donePath = join(dirs.done, `${intentId}.json`);
  const intent = readJson(claimedPath);
  if (!intent) return null;
  if (intent.claimed_by && intent.claimed_by !== agentId) return null;

  const finished = {
    ...intent,
    status,
    result,
    reason,
    completed_by: agentId,
    completed_at: nowIso(),
    updated_at: nowIso(),
  };
  atomicWriteJson(donePath, finished);
  if (existsSync(claimedPath)) unlinkSync(claimedPath);
  return finished;
}
