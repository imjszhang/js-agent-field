export function createNoopFieldPort() {
  return Object.freeze({
    isActive: false,
    publishFact() { return null; },
    readFacts() { return []; },
    postIntent() { return null; },
    claimIntent() { return null; },
    completeIntent() { return null; },
    rejectIntent() { return null; },
    scan() {
      return {
        agent_id: 'noop',
        scanned_at: new Date().toISOString(),
        facts: [],
        intents: [],
      };
    },
    listPendingIntents() { return []; },
    getManifest() { return null; },
    getManifests() { return []; },
    findAgentsWithCapability() { return []; },
    readReceipts() { return []; },
  });
}
