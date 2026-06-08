import { rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { AgentField } from '../../src/index.mjs';

const fieldPath = resolve(process.cwd(), '.demo-agent-field');
rmSync(fieldPath, { recursive: true, force: true });

const moltbook = new AgentField({
  fieldPath,
  agentId: 'moltbook',
  manifest: {
    id: 'moltbook',
    version: '9.0.0',
    description: 'Operations agent that publishes platform analytics.',
    publishes: ['x-analytics', 'post-performance'],
    capabilities: ['content-strategy-update'],
  },
});

moltbook.publishFact('x-analytics', {
  engagement_rate: 0.034,
  top_signal: 'technical posts outperform memes',
}, {
  confidence: 0.82,
});

console.log(`[agent-a] published x-analytics fact to ${fieldPath}`);
