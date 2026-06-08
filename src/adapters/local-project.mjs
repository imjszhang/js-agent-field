import { join } from 'node:path';
import { AgentField } from '../field.mjs';
import { discoverFieldPath } from '../discovery.mjs';
import { resolveManifestPath } from '../manifest-file.mjs';

export function createFromProjectDir(projectDir, opts = {}) {
  const manifestDir = join(projectDir, '.agent-field');
  const manifestPath = opts.manifestPath ?? resolveManifestPath(manifestDir);

  if (!manifestPath) {
    throw new Error(`No agent manifest found in '${manifestDir}'`);
  }

  return new AgentField({
    ...opts,
    fieldPath: opts.fieldPath ?? discoverFieldPath(projectDir),
    manifestPath,
    projectDir,
  });
}
