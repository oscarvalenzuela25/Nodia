import { createServer } from 'node:http';

const bucket = 'editorial-test';
const maxBytes = 8 * 1024 * 1024;

function storageError(response, status, code) {
  response.writeHead(status, { 'Content-Type': 'application/xml' });
  response.end('<Error><Code>' + code + '</Code></Error>');
}

export async function startEditorialStorageFixture() {
  const objects = new Map();
  const calls = [];
  let failPutAfterWrite = false;
  let blockedRead;

  const server = createServer(async (request, response) => {
    try {
      const path = new URL(request.url, 'http://localhost').pathname;
      if (!path.startsWith('/' + bucket + '/')) return storageError(response, 404, 'NoSuchBucket');
      const key = decodeURIComponent(path.slice(bucket.length + 2));
      calls.push({ method: request.method, key });
      if (request.method === 'PUT') {
        let size = 0;
        const chunks = [];
        for await (const bytes of request) {
          size += bytes.length;
          if (size > maxBytes) return storageError(response, 413, 'EntityTooLarge');
          chunks.push(bytes);
        }
        objects.set(key, Buffer.concat(chunks));
        if (failPutAfterWrite) {
          failPutAfterWrite = false;
          return storageError(response, 503, 'ServiceUnavailable');
        }
        response.writeHead(200, { ETag: '"editorial-test"' }).end();
      } else if (request.method === 'GET') {
        const bytes = objects.get(key);
        if (!bytes) return storageError(response, 404, 'NoSuchKey');
        if (blockedRead?.key === key) {
          const waiting = blockedRead;
          blockedRead = undefined;
          waiting.entered();
          await waiting.release;
        }
        response.writeHead(200, { 'Content-Type': 'image/jpeg', 'Content-Length': bytes.length }).end(bytes);
      } else if (request.method === 'DELETE') {
        objects.delete(key);
        response.writeHead(204).end();
      } else {
        storageError(response, 405, 'MethodNotAllowed');
      }
    } catch {
      response.destroy();
    }
  });
  await new Promise((resolve, reject) => server.listen(0, '127.0.0.1', resolve).once('error', reject));
  server.unref();

  return {
    env: {
      R2_ENDPOINT: 'http://127.0.0.1:' + server.address().port,
      R2_ACCOUNT_ID: 'synthetic',
      R2_ACCESS_KEY_ID: 'synthetic',
      R2_SECRET_ACCESS_KEY: 'synthetic',
      R2_BUCKET_NAME: bucket,
    },
    objects,
    calls,
    loseNextPutResponse() { failPutAfterWrite = true; },
    holdRead(key) {
      const entered = Promise.withResolvers();
      const gate = Promise.withResolvers();
      blockedRead = { key, entered: entered.resolve, release: gate.promise };
      return { entered: entered.promise, release: gate.resolve };
    },
    close: () => new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())),
  };
}
