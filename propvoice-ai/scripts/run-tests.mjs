import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const outFile = path.join(os.tmpdir(), `propvoice_guardrails_${Date.now()}.mjs`);

await build({
  entryPoints: ['tests/guardrails.test.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile: outFile,
  external: ['node:test', 'node:assert/strict'],
});

try {
  execFileSync(process.execPath, ['--test', outFile], { stdio: 'inherit' });
} finally {
  fs.rmSync(outFile, { force: true });
}
