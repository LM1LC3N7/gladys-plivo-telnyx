// -----------------------------------------------------------------------------
// The only network code: one HTTPS request to the provider chosen (Plivo or
// Telnyx), with a timeout, the module's User-Agent, `Accept: application/json`,
// the provider's authentication, no redirect followed, and an answer read up
// to a bound.
//
// Every failure says whether the message may have left (`sent`):
//   - 'no'    : nothing was taken: a status the provider documents as a refusal
//               before sending (Plivo: 400, 401, 404; Telnyx: 400, 401, 403,
//               404, 422), a 429, a redirect, a name or connection refused
//               before the request left;
//   - 'maybe' : the request may have reached the provider (a timeout, a
//               connection cut, a 5xx, any other 4xx (402, 403 of Plivo, 408,
//               409, 413, a relay's 499...), a 2xx that does not read or
//               carries a status this module does not know). Such a send is
//               never tried again: a second try could be a second paid message.
// The credentials travel in the Authorization header only (and the Plivo Auth
// ID in the path, as Plivo wants); no message here ever contains them, nor a
// phone number, nor what the provider answered in free text (only a Telnyx
// error code, digits of its documentation).
// -----------------------------------------------------------------------------

import { randomUUID } from 'node:crypto';
import { HTTP_TIMEOUT, MAX_ANSWER_BYTES, PROVIDERS, USER_AGENT } from './constants.js';

export class SendError extends Error {
  /**
   * `code`: 'refused' (401), 'forbidden' (403), 'invalid' (400, 422),
   * 'rate_limited' (429), 'server' (5xx), 'http' (other status), 'redirect',
   * 'timeout', 'network', 'too_large', 'unreadable', 'unknown_status'.
   */
  constructor(code, { status, sent = 'no', retryAfter, detail } = {}) {
    super(status ? `The provider answered ${status} (${code})` : `Request failed (${code})`);
    this.name = 'SendError';
    this.code = code;
    this.status = status;
    this.sent = sent;
    this.retryAfter = retryAfter;
    this.detail = detail;
  }
}

/**
 * The 4xx each provider documents as an error answered before anything is
 * queued (the message is not taken, nothing is billed). Any other 4xx is
 * "may have left".
 */
export const REFUSALS = {
  plivo: { 400: 'invalid', 401: 'refused', 404: 'http' },
  telnyx: { 400: 'invalid', 401: 'refused', 403: 'forbidden', 404: 'http', 422: 'invalid' },
};

/** Statuses of a Telnyx recipient that mean "taken". */
const TELNYX_TAKEN = new Set(['queued', 'sending', 'sent', 'delivered']);

/** Connection failures that happen before the request is written: nothing left. */
const BEFORE_SENDING =
  /^(ENOTFOUND|EAI_AGAIN|ECONNREFUSED|EHOSTUNREACH|ENETUNREACH|EADDRNOTAVAIL|UND_ERR_CONNECT_TIMEOUT|ERR_TLS_|CERT_|DEPTH_ZERO|SELF_SIGNED|UNABLE_TO_|ERR_SSL_)/;

/** Retry-After (seconds or an HTTP date) -> milliseconds, undefined when absent or invalid. */
export function retryAfterMs(value, now) {
  if (typeof value !== 'string' || value.length > 64) return undefined;
  if (/^\d+$/.test(value.trim())) return Number(value) * 1000;
  if (!/^[A-Za-z]{3}, /.test(value)) return undefined;
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, date - now) : undefined;
}

/** The body as text, refused past `limit` bytes (read in chunks, never whole). */
export async function readBounded(response, limit) {
  const tooLarge = () => new SendError('too_large', { status: response.status });
  const declared = Number(response.headers?.get?.('content-length'));
  if (Number.isFinite(declared) && declared > limit) {
    await response.body?.cancel?.().catch(() => {});
    throw tooLarge();
  }
  if (!response.body?.getReader) {
    const text = await response.text();
    if (Buffer.byteLength(text) > limit) throw tooLarge();
    return text;
  }
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel().catch(() => {});
      throw tooLarge();
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks).toString('utf8');
}

/** A Telnyx error code ("40310"): digits only, never free text. */
export const errorCode = (json) => {
  const code = Array.isArray(json?.errors) ? json.errors[0]?.code : undefined;
  return typeof code === 'string' && /^\d{3,6}$/.test(code) ? code : undefined;
};

function parse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function failure(err, sentIfUnknown) {
  if (err instanceof SendError) return err;
  if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
    return new SendError('timeout', { sent: sentIfUnknown });
  }
  const code = String(err?.cause?.code ?? err?.code ?? '');
  return new SendError('network', { sent: BEFORE_SENDING.test(code) ? 'no' : sentIfUnknown });
}

/** The Authorization header of Basic auth (RFC 7617, UTF-8). */
export const basicAuth = (user, secret) =>
  `Basic ${Buffer.from(`${user}:${secret}`, 'utf8').toString('base64')}`;

/** The Authorization header of the provider chosen. */
export const authorization = (config) =>
  config.provider === 'plivo' ? basicAuth(config.authId, config.key) : `Bearer ${config.key}`;

/**
 * One request. `op`: 'send' (POST of `body`) or 'account' (GET). Resolves
 * `{ status, json }` (json undefined when a 2xx body does not read); throws a
 * SendError otherwise. A failure of a send whose outcome is unknown is
 * `sent: 'maybe'`.
 */
export async function request(
  config,
  op,
  {
    body,
    fetchImpl = globalThis.fetch,
    now = Date.now,
    timeout = HTTP_TIMEOUT,
    limit = MAX_ANSWER_BYTES,
    idempotencyKey = randomUUID(),
  } = {},
) {
  const provider = PROVIDERS[config.provider];
  const post = op === 'send';
  const unknown = post ? 'maybe' : 'no';
  const headers = {
    'User-Agent': USER_AGENT,
    Accept: 'application/json',
    Authorization: authorization(config),
  };
  if (post) headers['Content-Type'] = 'application/json';
  // Telnyx: a key per message; a relay that would repeat the request gets the
  // first answer back instead of a second message.
  if (post && config.provider === 'telnyx') headers['Idempotency-Key'] = idempotencyKey;
  const path = post ? provider.sendPath(config.authId) : provider.accountPath(config.authId);
  const signal = AbortSignal.timeout(Math.max(1, timeout));
  let response;
  try {
    response = await fetchImpl(`${provider.base}${path}`, {
      method: post ? 'POST' : 'GET',
      headers,
      body: post ? JSON.stringify(body) : undefined,
      signal,
      redirect: 'manual',
    });
  } catch (err) {
    throw failure(err, unknown);
  }
  const { status } = response;
  if (status >= 200 && status < 300) {
    // Taken: an answer that does not read never turns it into "not sent".
    let json;
    try {
      json = parse(await readBounded(response, limit));
    } catch (err) {
      if (!(err instanceof SendError)) throw failure(err, unknown);
      json = undefined;
    }
    return { status, json };
  }
  let text = '';
  try {
    if (status >= 400 && status < 500) text = await readBounded(response, 4096);
    else await response.body?.cancel?.().catch(() => {});
  } catch {
    text = '';
  }
  const detail = config.provider === 'telnyx' ? errorCode(parse(text)) : undefined;
  if (status >= 300 && status < 400) throw new SendError('redirect', { status });
  if (status === 429) {
    const served = Date.parse(response.headers?.get?.('date') ?? '');
    throw new SendError('rate_limited', {
      status,
      retryAfter: retryAfterMs(
        response.headers?.get?.('retry-after'),
        Number.isFinite(served) ? served : now(),
      ),
    });
  }
  // A 5xx to a send: the provider may have taken it before failing.
  if (status >= 500) throw new SendError('server', { status, sent: unknown });
  const refusal = REFUSALS[config.provider][status];
  if (refusal) throw new SendError(refusal, { status, detail });
  // Any other 4xx is not documented as a refusal: the message may have left.
  throw new SendError(status === 403 ? 'forbidden' : 'http', { status, detail, sent: unknown });
}

/**
 * The outcome of a 2xx answer to a send of ONE message: `{ id, parts }` when
 * the provider took it, else a SendError `sent: 'maybe'` (an answer that does
 * not read or a status this module does not know).
 */
export function readSendAnswer(provider, json, status) {
  if (provider === 'plivo') {
    const ids = json?.message_uuid;
    const id = Array.isArray(ids) ? ids[0] : undefined;
    if (typeof id === 'string' && /^[0-9A-Za-z-]{8,64}$/.test(id)) return { id, parts: undefined };
    throw new SendError(json === undefined ? 'unreadable' : 'unknown_status', {
      status,
      sent: 'maybe',
    });
  }
  const data = json?.data;
  const id = typeof data?.id === 'string' && /^[0-9A-Za-z-]{8,64}$/.test(data.id) ? data.id : '';
  const to = Array.isArray(data?.to) ? data.to[0] : undefined;
  const state = to?.status;
  if (id && (state === undefined || TELNYX_TAKEN.has(state))) {
    const parts = Number(data.parts);
    return { id, parts: Number.isInteger(parts) && parts >= 1 && parts <= 20 ? parts : undefined };
  }
  throw new SendError(json === undefined ? 'unreadable' : 'unknown_status', {
    status,
    sent: 'maybe',
  });
}

/** The balance of an account answer, "12.34 USD", or '' when it does not read. */
export function readBalance(provider, json) {
  const raw = provider === 'plivo' ? json?.cash_credits : json?.data?.balance;
  const amount =
    (typeof raw === 'string' && /^-?\d{1,9}(\.\d{1,8})?$/.test(raw)) ||
    (typeof raw === 'number' && Number.isFinite(raw))
      ? Number(raw)
      : undefined;
  if (amount === undefined) return '';
  // Plivo accounts are in US dollars; Telnyx names its currency.
  const code = provider === 'plivo' ? 'USD' : json?.data?.currency;
  const currency = typeof code === 'string' && /^[A-Z]{3}$/.test(code) ? code : '';
  return `${amount.toFixed(2)} ${currency}`.trim();
}
