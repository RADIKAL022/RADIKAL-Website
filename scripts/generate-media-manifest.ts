/** Builds the Worker-safe index of bundled images without following symlinks or hidden paths. */
import { readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const imageRoot = path.join(root, 'public', 'images');
const output = path.join(root, 'src', 'lib', 'storage', 'bundled-media.json');
const extensions = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif', '.svg']);

function scan(directory: string): string[] {
  const paths: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) paths.push(...scan(absolute));
    else if (entry.isFile() && extensions.has(path.extname(entry.name).toLowerCase())) {
      paths.push(
        `/${path.relative(path.join(root, 'public'), absolute).split(path.sep).join('/')}`,
      );
    }
  }
  return paths;
}

writeFileSync(output, `${JSON.stringify(scan(imageRoot).sort(), null, 2)}\n`);
console.warn(`[cms] indexed bundled images in ${path.relative(root, output)}`);
