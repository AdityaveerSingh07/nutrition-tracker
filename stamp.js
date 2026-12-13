// Writes the fingerprint of every app file into sw.js. Run "npm run stamp" before each release;
// the tests fail if it was forgotten. The service worker refuses any file that doesn't match.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const read = f => readFileSync(new URL(f, import.meta.url));
export const hash = f => createHash('sha256').update(read(f)).digest('hex').slice(0, 16);
export function stamped() {
  const sw = read('sw.js').toString();
  return sw.replace(/const FILES = \{[^}]*\};/, m => `const FILES = {\n${[...m.matchAll(/'([^']+)': '/g)].map(([, f]) => `  '${f}': '${hash(f)}',`).join('\n')}\n};`);
}
if (process.argv[1]?.endsWith('stamp.js')) writeFileSync(new URL('sw.js', import.meta.url), stamped());
