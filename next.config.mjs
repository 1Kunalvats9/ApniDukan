import { readFileSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { PHASE_PRODUCTION_BUILD } from 'next/constants.js';

export default async function nextConfig(phase) {
  if (phase === PHASE_PRODUCTION_BUILD) {
    const { default: ts } = await import('typescript');
    const source = readFileSync('src/register-worker.ts', 'utf8').replace('__REGISTER_BUILD__', randomUUID());
    const { outputText } = ts.transpileModule(source, {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
    });
    writeFileSync('public/register-worker.js', outputText);
  }
  return {
    async headers() {
      return [{ source: '/register-worker.js', headers: [{ key:'Cache-Control', value:'no-cache' }] }];
    },
  };
}
