// A local stand-in for the game's Supabase project, for the FEEDBACK path end
// to end: the game sends a message to it, and the collector collects it.
//
//   node tools/feedback/standIn.mjs [--port=N]       (prints its URL, runs until killed)
//
// It answers only what those ask - an anonymous sign-up, the two feedback
// functions, a file upload, a session piece (`sessionTape.ts`), and the
// collector's reads, marks and deletes - and
// holds everything in memory. Nothing it is sent goes anywhere. A browser is
// pointed at it by answering its requests to the real project with this
// (`forwardProjectTo` in `tools/playtest/flightRecorderProof.mjs`); the
// collector by `SUPABASE_URL`. No check the real project makes is made here:
// it is for seeing a message travel, never for testing the database's rules
// (`tools/supabase/anonymousProbe.mjs` asks those of the real thing).
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': 'GET, POST, PATCH, DELETE, PUT, OPTIONS',
  'access-control-expose-headers': '*',
};

const tokenFor = (sub) =>
  ['{"alg":"HS256","typ":"JWT"}', JSON.stringify({ sub, role: 'authenticated', is_anonymous: true, exp: 4102444800 })]
    .map((part) => Buffer.from(part).toString('base64url'))
    .join('.') + '.c3RhbmQtaW4';

const subOf = (authorization = '') => {
  try {
    return JSON.parse(Buffer.from(authorization.replace(/^Bearer /, '').split('.')[1] ?? '', 'base64url').toString()).sub ?? null;
  } catch {
    return null;
  }
};

/** Starts the stand-in on `port` (0 for any) and resolves its URL, the messages it holds and a way to stop it. */
export async function startStandIn({ port = 0, log = () => undefined } = {}) {
  const rows = [];
  const files = new Map();
  const sessions = new Map();
  const server = createServer((request, response) => {
    const chunks = [];
    request.on('data', (chunk) => chunks.push(chunk));
    request.on('end', () => {
      const body = Buffer.concat(chunks);
      const url = new URL(request.url ?? '/', 'http://stand-in');
      const send = (status, value, type = 'application/json') => {
        const payload = value === undefined ? '' : Buffer.isBuffer(value) ? value : JSON.stringify(value);
        response.writeHead(status, { ...CORS, ...(payload === '' ? {} : { 'content-type': type }) });
        response.end(payload);
      };
      if (request.method === 'OPTIONS') return send(204);
      const path = url.pathname;
      log(`${request.method} ${path}`);
      if (path === '/auth/v1/signup' || path === '/auth/v1/token') {
        const id = randomUUID();
        return send(200, { access_token: tokenFor(id), token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, refresh_token: `r-${id}`, user: { id, aud: 'authenticated', role: 'authenticated', is_anonymous: true, app_metadata: {}, user_metadata: {} } });
      }
      if (path === '/auth/v1/user') {
        const id = subOf(request.headers.authorization);
        return send(200, { id, aud: 'authenticated', role: 'authenticated', is_anonymous: true, app_metadata: {}, user_metadata: {} });
      }
      if (path.startsWith('/auth/v1/')) return send(200, {});
      const rpc = /^\/rest\/v1\/rpc\/(\w+)$/.exec(path)?.[1];
      if (rpc === 'submit_feedback') {
        const args = JSON.parse(body.toString() || '{}');
        const sender = subOf(request.headers.authorization);
        if (!rows.some((row) => row.tag === args.tag && row.sender_uid === sender)) {
          rows.push({
            id: randomUUID(), tag: args.tag, sender_uid: sender, message: args.message ?? '', context: args.context ?? {},
            actions: args.actions ?? [], save: args.save ?? null, picture_path: args.picture_path ?? null,
            voice_paths: args.voice_paths ?? [], voice_ms: args.voice_ms ?? 0, recording_path: args.recording_path ?? null,
            written_at: args.written_at, created_at: new Date().toISOString(), received_at: null,
          });
        }
        return send(200, args.tag);
      }
      if (rpc === 'record_session_piece') {
        const args = JSON.parse(body.toString() || '{}');
        const name = `${args.session}/${String(args.piece).padStart(5, '0')}.json.gz`;
        const session = sessions.get(args.session) ?? { id: args.session, visitor: args.visitor, player_name: args.player_name, build: args.build, pieces: 0 };
        session.pieces = Math.max(session.pieces, args.piece + 1);
        session.player_name = args.player_name ?? session.player_name;
        sessions.set(args.session, session);
        return send(200, name);
      }
      if (rpc === 'unclaimed_feedback_uploads' || rpc === 'idle_anonymous_visitors' || rpc === 'console_leaderboard' || rpc === 'harbour_names' || rpc === 'my_submissions') return send(200, []);
      if (rpc) return send(200, null);
      if (path === '/rest/v1/feedback') {
        if (request.method === 'PATCH') {
          const id = url.searchParams.get('id')?.replace(/^eq\./, '');
          const changes = JSON.parse(body.toString() || '{}');
          for (const row of rows) if (row.id === id) Object.assign(row, changes);
          return send(204);
        }
        if (request.method === 'DELETE') return send(204);
        const unreceived = url.searchParams.get('received_at') === 'is.null';
        const after = url.searchParams.get('id')?.replace(/^gt\./, '') ?? '';
        const limit = Number(url.searchParams.get('limit') ?? 1000);
        const page = unreceived ? rows.filter((row) => row.received_at === null && row.id > after).sort((a, b) => a.id.localeCompare(b.id)).slice(0, limit) : [];
        return send(200, page);
      }
      const object = /^\/storage\/v1\/object\/(feedback|sessions)\/?(.*)$/.exec(path);
      if (object) {
        const name = `${object[1] === 'sessions' ? 'sessions:' : ''}${decodeURIComponent(object[2])}`;
        if (request.method === 'DELETE') {
          for (const prefix of JSON.parse(body.toString() || '{}').prefixes ?? []) files.delete(prefix);
          return send(200, []);
        }
        if (request.method === 'GET') {
          const file = files.get(name);
          return file ? send(200, file.bytes, file.type) : send(404, { message: 'Object not found' });
        }
        if (files.has(name)) return send(409, { statusCode: '409', error: 'Duplicate', message: 'The resource already exists' });
        const type = request.headers['content-type'] ?? 'application/octet-stream';
        // supabase-js uploads a Blob as a form, as the real storage API takes it: the file is its one file part.
        if (type.startsWith('multipart/form-data')) {
          void new Response(body, { headers: { 'content-type': type } }).formData().then(async (form) => {
            const part = [...form.values()].find((value) => typeof value !== 'string');
            files.set(name, { bytes: Buffer.from(await part.arrayBuffer()), type: part.type || 'application/octet-stream' });
            send(200, { Key: `${object[1]}/${object[2]}`, Id: randomUUID() });
          }, () => send(400, { message: 'not a form' }));
          return undefined;
        }
        files.set(name, { bytes: body, type });
        return send(200, { Key: `${object[1]}/${object[2]}`, Id: randomUUID() });
      }
      return send(404, { message: 'not in the stand-in' });
    });
  });
  await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve));
  const address = server.address();
  return {
    url: `http://127.0.0.1:${address.port}`,
    rows,
    files,
    sessions,
    stop: () => new Promise((resolve) => server.close(resolve)),
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.argv.find((arg) => arg.startsWith('--port='))?.split('=')[1] ?? 0);
  const standIn = await startStandIn({ port, log: (line) => console.error(line) });
  console.log(standIn.url);
}
