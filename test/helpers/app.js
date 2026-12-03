// -----------------------------------------------------------------------------
// The app against the SDK's fake Gladys, scripted Plivo and Telnyx APIs and a virtual
// clock (each read moves it 1 µs).
// -----------------------------------------------------------------------------

import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { App } from '../../src/app.js';
import { ACTIONS, PROVIDERS, SCENE_ACTION } from '../../src/constants.js';
import { createMemoryStore } from '../../src/store.js';
import { testClock } from './clock.js';

export const SECOND = 1000;
export const MINUTE = 60 * SECOND;
export const HOUR = 60 * MINUTE;
export const NOW = Date.parse('2026-11-14T09:00:00Z');

/** Test secrets, built at run time (never in the format of a real credential). */
export const KEY = ['TestSecret', '0123456789abcdef', 'SECRET'].join('-');
export const AUTH_ID = ['TESTID', '0123456789'].join('');

export const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  });

let seq = 0;
const uuid = () => `db3ce55a-7f1d-11e1-8ea7-${String((seq += 1)).padStart(12, '0')}`;
/** Plivo's answer to a send (202, documented example). */
export const plivoAccepted = () =>
  json({ message: 'message(s) queued', message_uuid: [uuid()], api_id: uuid() }, 202);
/** Telnyx's answer to a send of one message, with its recipient `status` and `parts`. */
export const telnyxAnswer = (status = 'queued', { parts = 1, to = '+33612345678' } = {}) =>
  json({
    data: {
      record_type: 'message',
      id: uuid(),
      parts,
      to: [{ phone_number: to, status }],
      cost: { amount: '0.0051', currency: 'USD' },
    },
  });
/** The provider's acceptance of a send: `parts` only said by Telnyx. */
export const accepted = (provider = 'plivo', parts = 1) =>
  provider === 'plivo' ? plivoAccepted() : telnyxAnswer('queued', { parts });

/** The recipient of a send request, "+<digits>", whatever the provider. */
export const toOf = (r) => (r.body.dst !== undefined ? `+${r.body.dst}` : r.body.to);
/** The text of a send request, whatever the provider. */
export const textOf = (r) => r.body.text;

/** A fetch failure like undici's: `code` on the cause, or a timeout. */
export function fetchError(kind) {
  if (kind === 'timeout') {
    const err = new Error('The operation was aborted due to timeout');
    err.name = 'TimeoutError';
    return err;
  }
  const err = new TypeError('fetch failed');
  err.cause = Object.assign(new Error(kind), { code: kind });
  return err;
}

/**
 * Plivo and Telnyx: `api.handler(request)` returns a Response, or a string
 * naming a failure ('timeout', 'ECONNRESET', 'ENOTFOUND'…); none = accepted.
 */
export function createApi() {
  const api = { requests: [], handler: undefined, inFlight: 0, peak: 0 };
  api.sends = () => api.requests.filter((r) => r.method === 'POST');
  api.fetch = async (url, init = {}) => {
    const u = new URL(String(url));
    const request = {
      url: String(url),
      path: `${u.pathname}${u.search}`,
      method: init.method,
      headers: init.headers ?? {},
      body: init.body ? JSON.parse(init.body) : undefined,
      init,
    };
    api.requests.push(request);
    api.inFlight += 1;
    api.peak = Math.max(api.peak, api.inFlight);
    try {
      const provider = Object.keys(PROVIDERS).find((k) => PROVIDERS[k].base === u.origin);
      request.provider = provider;
      if (!provider) return new Response('nope', { status: 404 });
      const out = api.handler ? await api.handler(request) : undefined;
      if (typeof out === 'string') throw fetchError(out);
      if (out instanceof Response) return out;
      if (request.method === 'POST') return accepted(provider);
      if (provider === 'plivo')
        return json({ account_type: 'standard', auth_id: AUTH_ID, cash_credits: '12.50000' });
      return json({ data: { balance: '12.50', currency: 'EUR', record_type: 'balance' } });
    } finally {
      api.inFlight -= 1;
    }
  };
  return api;
}

/** Plivo, the default provider. */
export const BASE_CONFIG = {
  provider: 'plivo',
  plivo_auth_id: AUTH_ID,
  plivo_auth_token: KEY,
  sender: '+1 415 555 0100',
  recipients: '+33 6 12 34 56 78, +44 7700 900123',
};
export const PROFILE = '4001767e-ce0f-4cae-9d5f-0d5e636e7809';
/** Telnyx, with its own key; the Plivo fields left empty. */
export const TELNYX = {
  provider: 'telnyx',
  telnyx_api_key: KEY,
  sender: '+1 415 555 0100',
  recipients: '+33 6 12 34 56 78, +44 7700 900123',
};
/** The numbers of BASE_CONFIG, in E.164. */
export const FR = '+33612345678';
export const UK = '+447700900123';

export async function setup({
  config = BASE_CONFIG,
  store = createMemoryStore(),
  now = NOW,
  start = true,
  handler,
  getConfig,
} = {}) {
  const gladys = createFakeGladys({ selector: 'plivo-telnyx', config });
  if (getConfig) gladys.getConfig = getConfig;
  const clock = testClock({ start: now });
  const api = createApi();
  api.handler = handler;
  const lines = [];
  const log = (...args) => lines.push(args.map(String).join(' '));
  let random = 0;
  const app = new App({
    gladys,
    logger: { info: log, warn: log, error: log, debug: log },
    now: clock.now,
    monotonic: clock.monotonic,
    timers: clock.timers,
    store,
    fetchImpl: api.fetch,
    random: (n) => String((random += 1)).padStart(n * 2, 'a'),
  });
  gladys.onSceneAction(SCENE_ACTION, (fields) => app.sceneSend(fields));
  gladys.onAction(ACTIONS.TEST, (fields) => app.testSend(fields));
  gladys.onAction(ACTIONS.CHECK, () => app.checkAccount());
  gladys.onConfigUpdated((c) => app.configUpdated(c));
  gladys.on('connected', () => app.connected());
  const wait = async (ms) => {
    await clock.advance(ms);
    await app.idle();
  };
  if (start) {
    await gladys.connect();
    await wait(0);
  }
  /** The scene action, as Gladys runs it: resolves the ack. */
  const scene = (fields) => gladys.fake.sceneAction(SCENE_ACTION, fields);
  return { app, gladys, clock, store, api, wait, lines, scene };
}

/** Everything the module wrote outside the API: logs, statuses, /data. */
export function leaked({ lines, gladys, store }) {
  return [
    ...lines,
    JSON.stringify(gladys.fake.connectionStatuses),
    JSON.stringify(store.data ?? {}),
  ].join('\n');
}
