import * as fs from 'node:fs';
import * as path from 'node:path';

function resolveFixturePath(relativePath: string): string {
  const p = path.resolve(process.cwd(), 'test', 'fixtures', relativePath);
  return p;
}

/** Reads a text fixture under test/fixtures. */
export function readTextFixture(relativePath: string): string {
  const p = resolveFixturePath(relativePath);
  return fs.readFileSync(p, 'utf-8');
}

/** Reads a JSON fixture under test/fixtures. */
export function readJsonFixture<T>(relativePath: string): T {
  const raw = readTextFixture(relativePath);
  return JSON.parse(raw) as T;
}
