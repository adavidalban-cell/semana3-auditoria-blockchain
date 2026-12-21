import { spawnSync } from 'node:child_process';
if (Number(process.versions.node.split('.')[0]) < 24) throw new Error('Se requiere Node.js 24 o posterior compatible.');
const r = spawnSync(process.execPath, ['--test', 'test/base.test.mjs'], { stdio: 'inherit' });
process.exitCode = r.status ?? 1;
