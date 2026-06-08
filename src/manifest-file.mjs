import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const MANIFEST_FILENAMES = Object.freeze([
  'manifest.json',
  'agent.manifest.json',
]);

export function loadManifestFile(filePath) {
  if (!filePath || !existsSync(filePath)) return null;
  try {
    const manifest = JSON.parse(readFileSync(filePath, 'utf-8'));
    if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
      throw new TypeError('manifest must be a JSON object');
    }
    return manifest;
  } catch (error) {
    throw new Error(`Failed to load agent manifest '${filePath}': ${error.message}`);
  }
}

export function resolveManifestPath(startDir) {
  if (!startDir) return null;
  for (const filename of MANIFEST_FILENAMES) {
    const candidate = join(startDir, filename);
    if (existsSync(candidate)) return candidate;
  }
  return null;
}
