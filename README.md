# js-agent-field

Created: 2026-06-08 20:39:37 +08:00

`js-agent-field` is a local, file-backed coordination layer for JavaScript agents. It lets independent agents cooperate through a shared intelligence field instead of direct RPC, a broker, or an OpenClaw-specific bridge.

## Core Idea

Agents exchange three semantic records:

- `Fact`: an observation or result published by an agent.
- `Intent`: a request for any agent with a matching capability.
- `Receipt`: the execution result for an intent.

Each agent also registers a manifest that declares what it can do, what it publishes, and what it subscribes to.

## Install

```bash
npm install
```

This package depends on the npm package `js-intel-store`.

## Quick Start

```javascript
import { AgentField } from 'js-agent-field';

const moltbook = new AgentField({
  fieldPath: 'D:/github/My/.agent-field',
  agentId: 'moltbook',
  manifest: {
    id: 'moltbook',
    capabilities: ['content-strategy-update'],
    publishes: ['x-analytics'],
    subscribes: ['strategy-update'],
  },
});

moltbook.publishFact('x-analytics', {
  engagement_rate: 0.034,
});
```

Another agent can scan the same field:

```javascript
const evolution = new AgentField({
  fieldPath: 'D:/github/My/.agent-field',
  agentId: 'evolution',
  manifest: {
    id: 'evolution',
    subscribes: ['x-analytics'],
    publishes: ['strategy-update'],
  },
});

const signals = evolution.scan();
```

## Directory Layout

```text
.agent-field/
  manifests/
    moltbook.json
    evolution.json
  facts/
    x-analytics/
      2026-06-08.jsonl
  intents/
    pending/
    claimed/
    done/
  receipts/
    receipts.jsonl
```

## API

`AgentField` is the main entry point:

- `publishFact(topic, payload, opts?)`
- `readFacts(topic, opts?)`
- `postIntent(capability, payload, opts?)`
- `claimIntent(intentId)`
- `completeIntent(intentId, result?)`
- `rejectIntent(intentId, reason?)`
- `scan(opts?)`
- `getManifest(agentId?)`
- `getManifests()`
- `findAgentsWithCapability(capability)`
- `readReceipts(opts?)`

## Intent Lifecycle

```text
pending -> claimed -> done
```

Intent claiming uses file rename as the atomic boundary. If two agents try to claim the same pending intent, only one rename succeeds.

## Demo

```bash
npm run demo
```

The demo runs two agents:

- `agent-a` publishes an `x-analytics` fact.
- `agent-b` scans that fact and posts a `content-strategy-update` intent.

## Design Boundaries

- No OpenClaw dependency.
- No network dependency.
- No central scheduler.
- No direct agent-to-agent dependency.
- Storage is backed by `js-intel-store`; intent claiming uses direct filesystem operations for atomic rename semantics.
