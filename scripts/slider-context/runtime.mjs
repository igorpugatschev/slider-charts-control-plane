import {existsSync} from 'node:fs';
import path from 'node:path';
import {defaultHome} from './store.mjs';
import {ContextClient, readServiceInfo} from './client.mjs';
import {startService} from './service.mjs';

export const RUNTIME_CONTRACT = 'slider-diagram-context-runtime-v1';

// Память не является обязательной для QA: при недоступном сервисе runtime возвращает
// типизированный отказ, а не бросает исключение в сценарий тестирования.
export class ContextRuntimeError extends Error {
  constructor(code, message) {
    super(message || code);
    this.name = 'ContextRuntimeError';
    this.code = code;
  }
}

async function probe(client) {
  try {
    const health = await client.health();
    return {ok: true, health};
  } catch (error) {
    return {ok: false, code: error?.code ?? 'CLIENT_UNAVAILABLE'};
  }
}

export function existingClient(home = defaultHome()) {
  if (!existsSync(path.join(home, 'service.json'))) return null;
  let info;
  try {
    info = readServiceInfo(home);
  } catch {
    return null;
  }
  return new ContextClient({url: info.url, token: info.token});
}

// ensureRuntime подключается к уже работающему сервису, а при его отсутствии поднимает
// собственный экземпляр на loopback. Возвращённый handle нужно закрыть, если он владелец сервиса.
export async function ensureRuntime({home = defaultHome(), start = true} = {}) {
  const existing = existingClient(home);
  if (existing) {
    const result = await probe(existing);
    if (result.ok) return {contract: RUNTIME_CONTRACT, status: 'ATTACHED', home, client: existing, service: null, health: result.health};
    // service.json мог остаться от завершившегося процесса: без разрешения на старт
    // сообщаем отказ, с разрешением поднимаем новый сервис и перезаписываем service.json.
    if (!start) throw new ContextRuntimeError('CONTEXT_SERVICE_UNREACHABLE', `сервис из service.json не отвечает: ${result.code}`);
  } else if (!start) {
    throw new ContextRuntimeError('CONTEXT_SERVICE_NOT_RUNNING', 'сервис памяти не запущен');
  }
  const service = await startService({home});
  const client = new ContextClient({url: service.url, token: service.token});
  const result = await probe(client);
  if (!result.ok) {
    await service.close();
    throw new ContextRuntimeError('CONTEXT_SERVICE_START_FAILED', result.code);
  }
  return {contract: RUNTIME_CONTRACT, status: 'STARTED', home, client, service, health: result.health};
}

export async function withRuntime(options, run) {
  const runtime = await ensureRuntime(options);
  try {
    return await run(runtime);
  } finally {
    if (runtime.service) await runtime.service.close();
  }
}
