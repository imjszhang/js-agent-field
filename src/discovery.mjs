import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { homedir } from 'node:os';

export function discoverFieldPath(startDir = process.cwd()) {
  if (process.env.AGENT_FIELD_PATH) {
    return resolve(process.env.AGENT_FIELD_PATH);
  }

  let current = resolve(startDir);
  let parent = dirname(current);

  while (parent && parent !== current) {
    const candidate = join(parent, '.agent-field');
    if (existsSync(candidate)) return candidate;
    current = parent;
    parent = dirname(current);
  }

  return join(homedir(), '.agent-field');
}
