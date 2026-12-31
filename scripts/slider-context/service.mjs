import {createServer} from 'node:http';
import {randomBytes} from 'node:crypto';
import {chmodSync, existsSync, readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import path from 'node:path';
import {openStore, defaultHome, ContextStoreError} from './store.mjs';

export const SERVICE_NAME = 'slider-diagram-context-store';
export const SERVICE_VERSION = '0.1.0';
export const MAX_BODY_BYTES = 1024 * 1024;

const READ_OPERATIONS = new Set(['read', 'list_context', 'get_snapshot', 'diff_snapshots', 'get_source', 'get_stage', 'list_stages', 'pending_telemetry', 'resolve_telemetry_reference', 'health']);
const WRITE_OPERATIONS = new Set(['append', 'unlink', 'snapshot', 'start_refresh', 'finish_refresh', 'record_assessment', 'start_stage', 'checkpoint_stage', 'complete_stage', 'stop_stage', 'ack_telemetry']);

export class ContextServiceError extends Error {
  constructor(code, message, status = 400) {
    super(message || code);
    this.name = 'ContextServiceError';
    this.code = code;
    this.status = status;
  }
}

function ensureToken(home) {
  const tokenPath = path.join(home, 'access-token');
  if (!existsSync(tokenPath)) {
    mkdirSync(home, {recursive: true, mode: 0o700});
    const token = randomBytes(32).toString('hex');
    writeFileSync(tokenPath, token + '\n', {mode: 0o600, flag: 'wx'});
    return token;
  }
  const token = readFileSync(tokenPath, 'utf8').trim();
  if (!token) throw new ContextServiceError('TOKEN_EMPTY', 'access-token пуст', 500);
  try {
    chmodSync(tokenPath, 0o600);
  } catch {
    // Windows ACL: права проверяются отдельно, ошибка chmod не фатальна.
  }
  return token;
}

function dispatch(store, body) {
  if (!body || typeof body !== 'object') throw new ContextServiceError('INVALID_REQUEST', 'нужен JSON-объект');
  const operation = body.operation;
  const params = body.params ?? {};
  if (typeof operation !== 'string') throw new ContextServiceError('INVALID_REQUEST', 'operation обязателен');
  if (!READ_OPERATIONS.has(operation) && !WRITE_OPERATIONS.has(operation)) {
    throw new ContextServiceError('UNKNOWN_OPERATION', `неизвестная операция: ${operation}`, 400);
  }
  switch (operation) {
    case 'pending_telemetry':
      return store.pendingTelemetry(params);
    case 'resolve_telemetry_reference':
      return store.resolveTelemetryReference(params);
    case 'ack_telemetry':
      return store.ackTelemetry(params);
    case 'health':
      return store.health();
    case 'read':
      return store.read(params);
    case 'list_context':
      return store.listContext(params);
    case 'get_snapshot':
      return store.getSnapshot(params);
    case 'diff_snapshots':
      return store.diffSnapshots(params);
    case 'get_source':
      return store.getSource(params);
    case 'get_stage':
      return store.getStage(params);
    case 'list_stages':
      return store.listStages(params);
    case 'record_assessment':
      return store.recordAssessment(params);
    case 'start_stage':
      return store.startStage(params);
    case 'checkpoint_stage':
      return store.checkpointStage(params);
    case 'complete_stage':
      return store.completeStage(params);
    case 'stop_stage':
      return store.stopStage(params);
    case 'start_refresh':
      return store.startRefresh(params);
    case 'finish_refresh':
      return store.finishRefresh(params);
    case 'append':
      return store.append(params);
    case 'unlink':
      return store.unlink(params);
    case 'snapshot':
      return store.snapshot(params);
    default:
      throw new ContextServiceError('UNKNOWN_OPERATION', `неизвестная операция: ${operation}`, 400);
  }
}

async function readBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new ContextServiceError('REQUEST_TOO_LARGE', 'тело запроса больше 1 MiB', 413);
    chunks.push(chunk);
  }
  if (size === 0) throw new ContextServiceError('INVALID_REQUEST', 'пустое тело запроса', 400);
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new ContextServiceError('INVALID_JSON', 'тело не является JSON', 400);
  }
}

function statusOf(error) {
  if (error instanceof ContextServiceError) return error.status;
  if (error instanceof ContextStoreError) {
    if (error.code === 'IDEMPOTENCY_CONFLICT' || error.code === 'REVISION_CONFLICT') return 409;
    if (error.code === 'ITEM_NOT_IN_SCOPE') return 404;
    return 400;
  }
  return 500;
}

export async function startService({home = defaultHome(), token = null, port = 0, host = '127.0.0.1'} = {}) {
  const store = await openStore({home});
  const expectedToken = token ?? ensureToken(home);
  const server = createServer(async (request, response) => {
    const send = (status, payload) => {
      const body = JSON.stringify(payload);
      response.writeHead(status, {'content-type': 'application/json; charset=utf-8', 'content-length': Buffer.byteLength(body)});
      response.end(body);
    };
    try {
      if (request.method !== 'POST' || request.url !== '/v1/context') {
        throw new ContextServiceError('NOT_FOUND', 'поддерживается только POST /v1/context', 404);
      }
      const authorization = request.headers.authorization ?? '';
      const presented = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
      if (!presented || presented !== expectedToken) {
        throw new ContextServiceError('UNAUTHORIZED', 'неверный токен доступа', 401);
      }
      if (request.headers.origin) {
        throw new ContextServiceError('ORIGIN_FORBIDDEN', 'запросы с Origin запрещены', 403);
      }
      send(200, dispatch(store, await readBody(request)));
    } catch (error) {
      send(statusOf(error), {status: 'ERROR', code: error.code ?? 'INTERNAL', message: error.message});
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, resolve);
  });
  const address = server.address();
  const port_ = typeof address === 'object' && address ? address.port : port;
  const url = `http://${host}:${port_}/v1/context`;
  const serviceInfo = {name: SERVICE_NAME, version: SERVICE_VERSION, url, token: expectedToken, home, pid: process.pid};
  try {
    writeFileSync(path.join(home, 'service.json'), JSON.stringify(serviceInfo, null, 2) + '\n', {mode: 0o600});
  } catch {
    // service.json не обязателен: клиент можно создать по явному url и токену.
  }
  return {
    host,
    port: port_,
    home,
    token: expectedToken,
    url,
    async close() {
      await new Promise(resolve => server.close(resolve));
      store.close();
    }
  };
}
