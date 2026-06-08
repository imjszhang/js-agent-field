import { readFacts } from './fact.mjs';
import { listPendingIntents } from './intent.mjs';

export function scanField({
  fieldPath,
  agentId,
  manifest,
  since = null,
  days = 3,
  limitPerTopic = null,
  timezone,
  logger,
} = {}) {
  const subscribes = Array.isArray(manifest?.subscribes) ? manifest.subscribes : [];
  const capabilities = Array.isArray(manifest?.capabilities) ? manifest.capabilities : [];

  const facts = subscribes.flatMap(topic =>
    readFacts({
      fieldPath,
      topic,
      since,
      days,
      limit: limitPerTopic,
      timezone,
      logger,
    }).filter(fact => fact.from !== agentId),
  );

  const intents = listPendingIntents({
    fieldPath,
    capabilities,
  }).filter(intent => intent.from !== agentId);

  return {
    agent_id: agentId,
    scanned_at: new Date().toISOString(),
    facts,
    intents,
  };
}
