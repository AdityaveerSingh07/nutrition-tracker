import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { stamped } from '../stamp.js';
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
test('sw.js lists every app file', () => { for (const f of readdirSync(new URL('../js', import.meta.url))) assert.ok(sw.includes(`'js/${f}'`), f); });
test('sw.js fingerprints are current (npm run stamp)', () => assert.equal(sw, stamped()));
