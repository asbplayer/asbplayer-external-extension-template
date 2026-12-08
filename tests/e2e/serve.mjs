// SPDX-License-Identifier: Unlicense

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');
const port = 4173;
const host = '127.0.0.1';
const contentTypes = {
    '.html': 'text/html; charset=utf-8',
    '.webm': 'video/webm',
    '.json': 'application/json',
    '.js': 'text/javascript',
};

function contentType(file) {
    return contentTypes[path.extname(file)] ?? 'application/octet-stream';
}

const server = createServer(async (request, response) => {
    const url = new URL(request.url ?? '/', `http://${request.headers.host ?? host}`);
    const relative = url.pathname === '/' ? '/video.html' : url.pathname;
    const file = path.resolve(root, `.${relative}`);

    if (!file.startsWith(`${root}${path.sep}`)) {
        response.writeHead(403).end('forbidden');
        return;
    }

    let body;

    try {
        body = await readFile(file);
    } catch {
        response.writeHead(404).end('not found');
        return;
    }

    const headers = {
        'accept-ranges': 'bytes',
        'cache-control': 'no-store',
        'content-type': contentType(file),
    };
    const range = request.headers.range;
    const match = range === undefined ? null : /^bytes=(\d*)-(\d*)$/.exec(range);

    if (match !== null) {
        const start = match[1] === '' ? 0 : Number(match[1]);
        const end = match[2] === '' ? body.length - 1 : Number(match[2]);

        if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= body.length) {
            response.writeHead(416, { ...headers, 'content-range': `bytes */${body.length}` }).end();
            return;
        }

        const slice = body.subarray(start, end + 1);
        response.writeHead(206, {
            ...headers,
            'content-range': `bytes ${start}-${end}/${body.length}`,
            'content-length': slice.length,
        });
        response.end(slice);
        return;
    }

    response.writeHead(200, { ...headers, 'content-length': body.length });
    response.end(body);
});

server.listen(port, host, () => {
    console.log(`[e2e] fixture server: http://${host}:${port}/video.html`);
});
