// Assembles deploy/ar-studio: the built client plus the API bundled into one Vercel function.
// Deploy: npm run build:vercel && cd deploy/ar-studio && vercel deploy --prod
import { build } from 'esbuild';
import { cpSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';

const out = 'deploy/ar-studio';
for (const f of ['assets', 'demo', 'api', 'index.html']) rmSync(`${out}/${f}`, { recursive: true, force: true }); // keeps .vercel (project link)
mkdirSync(out, { recursive: true });
cpSync('client/dist', out, { recursive: true });
await build({
  entryPoints: ['server/src/vercel.ts'],
  bundle: true, platform: 'node', format: 'esm', target: 'node20',
  outfile: `${out}/api/index.mjs`,
  banner: { js: "import{createRequire}from'module';const require=createRequire(import.meta.url);" },
  logLevel: 'warning',
});
writeFileSync(`${out}/vercel.json`, JSON.stringify({
  rewrites: [{ source: '/api/(.*)', destination: '/api/index' }],
  functions: { 'api/index.mjs': { maxDuration: 30 } },
}, null, 2));
