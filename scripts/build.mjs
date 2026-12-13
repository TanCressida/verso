// Build : bundle JS/CSS avec esbuild, copie des fichiers statiques, empreinte du service worker.
import { build, context } from 'esbuild';
import { cp, mkdir, rm, readFile, writeFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const watch = process.argv.includes('--watch');
const out = 'dist';

const common = {
  entryPoints: { app: 'src/main.js' },
  bundle: true,
  format: 'esm',
  target: ['safari16'],
  outdir: out,
  minify: !watch,
  sourcemap: watch ? 'inline' : false,
  loader: { '.svg': 'text', '.css': 'css' },
  logLevel: 'info',
  entryNames: '[name]',
};

async function copyStatic() {
  await cp('public', out, { recursive: true });
}

async function stamp() {
  // Version de cache = empreinte du contenu de dist (hors sw.js lui-même).
  const files = [];
  async function walk(dir) {
    for (const e of await readdir(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) await walk(p);
      else if (e.name !== 'sw.js') files.push(p);
    }
  }
  await walk(out);
  files.sort();
  const h = createHash('sha256');
  for (const f of files) { h.update(f); h.update(await readFile(f)); }
  const version = h.digest('hex').slice(0, 12);
  const list = files.map((f) => './' + f.slice(out.length + 1).replaceAll('\\', '/')).filter((f) => !f.startsWith('./splash/') && !f.endsWith('.map'));
  const sw = (await readFile(join(out, 'sw.js'), 'utf8'))
    .replace('__VERSION__', version)
    .replace('__PRECACHE__', JSON.stringify(list));
  await writeFile(join(out, 'sw.js'), sw);
  console.log(`build ${version} : ${list.length} fichiers`);
}

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
await copyStatic();

if (watch) {
  const ctx = await context(common);
  await ctx.watch();
  console.log('watch…');
} else {
  await build(common);
  await stamp();
}
