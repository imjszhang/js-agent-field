import { resolve } from 'node:path';
import { AgentField } from '../../src/index.mjs';

const fieldPath = resolve(process.cwd(), '.demo-agent-field');

const evolution = new AgentField({
  fieldPath,
  agentId: 'evolution',
  manifest: {
    id: 'evolution',
    version: '0.1.0',
    description: 'Strategy agent that observes analytics and posts directives.',
    subscribes: ['x-analytics'],
    publishes: ['strategy-update'],
  },
});

const scan = evolution.scan();
const analytics = scan.facts[0];

if (!analytics) {
  console.log('[agent-b] no x-analytics facts found');
  process.exit(0);
}

const intent = evolution.postIntent('content-strategy-update', {
  recommendation: 'increase technical depth in upcoming posts',
  evidence: analytics.payload,
});

console.log(`[agent-b] saw ${scan.facts.length} fact(s) and posted intent ${intent.id}`);
