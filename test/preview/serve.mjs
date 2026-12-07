// Static file server for the visual preview fixture. Serves the workspace so
// the overlay page can load the built lyrics-overlay.js exactly as Spotify does.
import http from 'node:http';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PORT = Number(process.env.PORT || 3000);

const TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.png': 'image/png',
    '.svg': 'image/svg+xml',
};

http.createServer(async (request, response) => {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    // The preview bootstrap always lands on the root, so the gallery lives there.
    const relative = pathname === '/' || pathname.endsWith('/') ? `${pathname === '/' ? '/test/preview/' : pathname}index.html` : pathname;
    const file = path.join(ROOT, relative);

    if (!file.startsWith(ROOT)) {
        response.writeHead(403).end('forbidden');
        return;
    }

    try {
        const body = await readFile(file);
        response.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
        response.end(body);
    } catch {
        response.writeHead(404).end('not found');
    }
}).listen(PORT, '0.0.0.0', () => {
    console.log(`Overlay preview on http://127.0.0.1:${PORT}/test/preview/`);
});
