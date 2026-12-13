import { cp, mkdir, rm } from 'node:fs/promises';

const output = new URL('../dist/', import.meta.url);
await rm(output, { recursive: true, force: true });
await mkdir(output);

for (const file of ['.nojekyll', 'index.html', 'styles.css', 'site.js', 'light-scene.js', 'assets']) {
  await cp(new URL(`../${file}`, import.meta.url), new URL(file, output), { recursive: true });
}
