import { createStorageEngine } from './specs.mjs';
import { publishFact as publishFactRecord, readFacts as readFactRecords } from './fact.mjs';
import {
  claimIntent as claimIntentRecord,
  completeIntent as completeIntentRecord,
  listPendingIntents,
  postIntent as postIntentRecord,
  readClaimedIntent,
  rejectIntent as rejectIntentRecord,
} from './intent.mjs';
import {
  findAgentsWithCapability,
  listManifests,
  readManifest,
  registerManifest,
} from './manifest.mjs';
import { discoverFieldPath } from './discovery.mjs';
import { loadManifestFile } from './manifest-file.mjs';
import { readReceipts, writeReceipt } from './receipt.mjs';
import { scanField } from './scanner.mjs';
import { assertNonEmptyString } from './utils.mjs';

export class AgentField {
  constructor({
    fieldPath,
    agentId,
    manifest = {},
    manifestPath = null,
    projectDir = process.cwd(),
    timezone = 'UTC',
    logger,
  } = {}) {
    const fileManifest = manifestPath ? loadManifestFile(manifestPath) : null;
    const mergedManifest = { ...manifest, ...(fileManifest ?? {}) };

    this.fieldPath = assertNonEmptyString(
      fieldPath ?? discoverFieldPath(projectDir),
      'fieldPath',
    );
    this.agentId = assertNonEmptyString(agentId ?? mergedManifest.id, 'agentId');
    this.timezone = timezone;
    this.logger = logger;
    this.engine = createStorageEngine({ fieldPath: this.fieldPath, timezone, logger });
    this.manifest = registerManifest(this.engine, this.agentId, mergedManifest);
  }

  publishFact(topic, payload, opts = {}) {
    return publishFactRecord({
      fieldPath: this.fieldPath,
      agentId: this.agentId,
      topic,
      payload,
      confidence: opts.confidence ?? null,
      context: opts.context ?? null,
      retentionDays: opts.retentionDays ?? null,
      timezone: this.timezone,
      logger: this.logger,
    });
  }

  readFacts(topic, opts = {}) {
    return readFactRecords({
      fieldPath: this.fieldPath,
      topic,
      since: opts.since ?? null,
      from: opts.from ?? null,
      limit: opts.limit ?? null,
      days: opts.days ?? 3,
      timezone: this.timezone,
      logger: this.logger,
    });
  }

  postIntent(capability, payload, opts = {}) {
    return postIntentRecord({
      fieldPath: this.fieldPath,
      agentId: this.agentId,
      capability,
      payload,
      priority: opts.priority ?? 'normal',
      ttlHours: opts.ttlHours ?? opts.ttl_hours ?? 24,
      context: opts.context ?? null,
    });
  }

  claimIntent(intentId) {
    const canClaim = listPendingIntents({
      fieldPath: this.fieldPath,
      capabilities: this.manifest.capabilities,
    }).some(intent => intent.id === intentId);
    if (!canClaim) return null;

    return claimIntentRecord({
      fieldPath: this.fieldPath,
      agentId: this.agentId,
      intentId,
    });
  }

  completeIntent(intentId, result = null) {
    const claimed = readClaimedIntent({ fieldPath: this.fieldPath, intentId });
    const finished = completeIntentRecord({
      fieldPath: this.fieldPath,
      agentId: this.agentId,
      intentId,
      result,
    });
    if (!finished) return null;
    writeReceipt(this.engine, {
      agentId: this.agentId,
      intent: claimed ?? finished,
      status: 'completed',
      result,
    });
    return finished;
  }

  rejectIntent(intentId, reason = null) {
    const claimed = readClaimedIntent({ fieldPath: this.fieldPath, intentId });
    const finished = rejectIntentRecord({
      fieldPath: this.fieldPath,
      agentId: this.agentId,
      intentId,
      reason,
    });
    if (!finished) return null;
    writeReceipt(this.engine, {
      agentId: this.agentId,
      intent: claimed ?? finished,
      status: 'rejected',
      reason,
    });
    return finished;
  }

  scan(opts = {}) {
    return scanField({
      fieldPath: this.fieldPath,
      agentId: this.agentId,
      manifest: this.manifest,
      since: opts.since ?? null,
      days: opts.days ?? 3,
      limitPerTopic: opts.limitPerTopic ?? null,
      timezone: this.timezone,
      logger: this.logger,
    });
  }

  listPendingIntents() {
    return listPendingIntents({
      fieldPath: this.fieldPath,
      capabilities: this.manifest.capabilities,
    });
  }

  getManifest(agentId = this.agentId) {
    return readManifest(this.engine, agentId);
  }

  getManifests() {
    return listManifests(this.engine);
  }

  findAgentsWithCapability(capability) {
    return findAgentsWithCapability(this.engine, capability);
  }

  readReceipts(opts = {}) {
    return readReceipts(this.engine, opts);
  }
}
