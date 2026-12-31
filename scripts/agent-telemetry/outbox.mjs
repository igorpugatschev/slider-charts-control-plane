function unavailable(error) {
  return {status: ['UNAUTHORIZED', 'AUTH_BLOCKED'].includes(error?.code) ? 'AUTH_BLOCKED' : error?.code === 'EVENT_EXPIRED' ? 'EXPIRED' : 'UNAVAILABLE'};
}

export async function drainOutbox({client, telemetry, limit = 100}) {
  if (!telemetry) return {status: 'DISABLED', delivered: 0};
  if (!client) return {status: 'UNAVAILABLE', delivered: 0};
  let delivered = 0;
  try {
    const pending = await client.pendingTelemetry({limit});
    if (!Array.isArray(pending?.references)) return {status: 'UNAVAILABLE', delivered};
    for (const reference of pending.references) {
      // registerReference возвращается только после COMMIT; потерянный ACK безопасно повторяется.
      await telemetry.registerReference(reference);
      await client.ackTelemetry(reference);
      delivered++;
    }
    return {status: 'DELIVERED', delivered};
  } catch (error) { return {...unavailable(error), delivered}; }
}

export async function resolveReference({client, reference}) {
  if (!client) return {status: 'UNAVAILABLE'};
  try {
    const result = await client.resolveTelemetryReference({storeId: reference?.storeId, eventId: reference?.eventId});
    return ['RESOLVED', 'EXPIRED', 'UNKNOWN', 'AUTH_BLOCKED', 'UNAVAILABLE'].includes(result?.status) ? result : {status: 'UNAVAILABLE'};
  } catch (error) { return unavailable(error); }
}
