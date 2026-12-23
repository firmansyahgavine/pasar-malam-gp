// Optional local server for play-testing: `node serve.ts`, then open
// http://localhost:8322/game/ — the game itself needs no server and
// also runs straight from file:// with zero network requests.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const types: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json',
  '.jpg': 'image/jpeg', '.md': 'text/plain',
};
createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url || '/', 'http://x').pathname);
    if (rel.endsWith('/')) rel += 'index.html';
    const path = normalize(join(root, rel));
    if (!path.startsWith(root)) throw new Error('outside root');
    const body = await readFile(path);
    res.writeHead(200, { 'content-type': types[extname(path)] || 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404); res.end('not found');
  }
}).listen(8322, () => console.log('Pasar Malam GP at http://localhost:8322/game/'));
