import {existsSync, readFileSync} from 'node:fs';
import path from 'node:path';

export const CLIENT_NAME = 'slider-diagram-context-client';

export class ContextClientError extends Error {
  constructor(code, message, status = 0) {
    super(message || code);
    this.name = 'ContextClientError';
    this.code = code;
    this.status = status;
  }
}

export class ContextClient {
  #url;
  #token;
  #timeoutMs;

  constructor({url, token, timeoutMs = 30_000}) {
    if (typeof url !== 'string' || !url) throw new ContextClientError('CLIENT_URL_REQUIRED', 'нужен url сервиса');
    if (typeof token !== 'string' || !token) throw new ContextClientError('CLIENT_TOKEN_REQUIRED', 'нужен токен доступа');
    if (!/^http:\/\/127\.0\.0\.1:\d+\/v1\/context$/.test(url) && !/^http:\/\/localhost:\d+\/v1\/context$/.test(url)) {
      throw new ContextClientError('CLIENT_URL_NOT_LOOPBACK', 'разрешён только loopback-адрес сервиса');
    }
    this.#url = url;
    this.#token = token;
    this.#timeoutMs = timeoutMs;
  }

  async call(operation, params = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.#timeoutMs);
    try {
      const response = await fetch(this.#url, {
        method: 'POST',
        headers: {'content-type': 'application/json', authorization: `Bearer ${this.#token}`},
        body: JSON.stringify({operation, params}),
        signal: controller.signal
      });
      const text = await response.text();
      let payload = null;
      try {
        payload = text ? JSON.parse(text) : null;
      } catch {
        throw new ContextClientError('CLIENT_INVALID_RESPONSE', 'сервис вернул не JSON', response.status);
      }
      if (!response.ok) {
        throw new ContextClientError(payload?.code ?? 'CLIENT_HTTP_ERROR', payload?.message ?? 'ошибка сервиса', response.status);
      }
      return payload;
    } catch (error) {
      if (error instanceof ContextClientError) throw error;
      if (error?.name === 'AbortError') throw new ContextClientError('CLIENT_TIMEOUT', 'сервис не ответил вовремя');
      throw new ContextClientError('CLIENT_UNAVAILABLE', error?.message ?? 'сервис недоступен');
    } finally {
      clearTimeout(timer);
    }
  }

  health() {
    return this.call('health');
  }

  pendingTelemetry(params) { return this.call('pending_telemetry', params); }
  ackTelemetry(params) { return this.call('ack_telemetry', params); }
  resolveTelemetryReference(params) { return this.call('resolve_telemetry_reference', params); }

  append(params) {
    return this.call('append', params);
  }

  unlink(params) {
    return this.call('unlink', params);
  }

  read(params) {
    return this.call('read', params);
  }

  listContext(params) {
    return this.call('list_context', params);
  }

  snapshot(params) {
    return this.call('snapshot', params);
  }

  getSnapshot(params) {
    return this.call('get_snapshot', params);
  }

  diffSnapshots(params) {
    return this.call('diff_snapshots', params);
  }

  getSource(params) {
    return this.call('get_source', params);
  }

  recordAssessment(params) {
    return this.call('record_assessment', params);
  }

  startStage(params) {
    return this.call('start_stage', params);
  }

  checkpointStage(params) {
    return this.call('checkpoint_stage', params);
  }

  completeStage(params) {
    return this.call('complete_stage', params);
  }

  stopStage(params) {
    return this.call('stop_stage', params);
  }

  getStage(params) {
    return this.call('get_stage', params);
  }

  listStages(params) {
    return this.call('list_stages', params);
  }

  startRefresh(params) {
    return this.call('start_refresh', params);
  }

  finishRefresh(params) {
    return this.call('finish_refresh', params);
  }
}

export function readServiceInfo(home) {
  const file = path.join(home, 'service.json');
  if (!existsSync(file)) throw new ContextClientError('SERVICE_INFO_MISSING', `нет ${file}`);
  const info = JSON.parse(readFileSync(file, 'utf8'));
  if (!info?.url || !info?.token) throw new ContextClientError('SERVICE_INFO_INVALID', 'service.json без url или token');
  return info;
}

export function createClientFromHome(home, options = {}) {
  const info = readServiceInfo(home);
  return new ContextClient({url: info.url, token: info.token, ...options});
}
