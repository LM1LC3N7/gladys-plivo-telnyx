// -----------------------------------------------------------------------------
// Keys of the manifest, bounds and delays. The manifest keys are forever: a
// renamed key is a removed key for every scene and configuration using it.
// -----------------------------------------------------------------------------

import { readFileSync } from 'node:fs';

/** The version of this integration, from package.json (copied in the image). */
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

export const VERSION = pkg.version;
export const USER_AGENT = `gladys-plivo-telnyx/${VERSION} (+https://github.com/LM1LC3N7/gladys-plivo-telnyx)`;

/**
 * The two providers, read on 2026-12-03 in their official documentation:
 *   - Plivo Message API (https://www.plivo.com/docs/messaging/api/message/):
 *     POST /v1/Account/{auth_id}/Message/ with HTTP Basic auth (Auth ID and
 *     Auth Token), JSON `{ src, dst, text, type }`, answer
 *     `{ message_uuid: [..], api_id }`; GET /v1/Account/{auth_id}/ reads the
 *     account (`cash_credits`).
 *   - Telnyx Messaging API v2 (https://developers.telnyx.com/api/messaging/send-message):
 *     POST /v2/messages with `Authorization: Bearer <API key>`, JSON
 *     `{ from, to, text, type, messaging_profile_id }`, answer
 *     `{ data: { id, parts, to: [{ status }] } }`; GET /v2/balance reads the
 *     balance (`data.balance`, `data.currency`).
 * One provider at a time, chosen in the configuration.
 */
export const PROVIDERS = {
  plivo: {
    name: 'Plivo',
    base: 'https://api.plivo.com',
    sendPath: (authId) => `/v1/Account/${authId}/Message/`,
    accountPath: (authId) => `/v1/Account/${authId}/`,
  },
  telnyx: {
    name: 'Telnyx',
    base: 'https://api.telnyx.com',
    sendPath: () => '/v2/messages',
    accountPath: () => '/v2/balance',
  },
};
export const PROVIDER_KEYS = Object.keys(PROVIDERS);

export const CONFIG = {
  PROVIDER: 'provider',
  PLIVO_AUTH_ID: 'plivo_auth_id',
  PLIVO_AUTH_TOKEN: 'plivo_auth_token',
  TELNYX_API_KEY: 'telnyx_api_key',
  TELNYX_PROFILE: 'telnyx_messaging_profile_id',
  SENDER: 'sender',
  RECIPIENTS: 'recipients',
  MAX_PER_DAY: 'max_sms_per_day',
  MAX_PARTS: 'max_parts',
  ACCENTS: 'accents',
};

export const ACTIONS = { CHECK: 'check_account', TEST: 'send_test' };
export const SCENE_ACTION = 'send_sms';

/** Defaults, mirrored by the manifest (test/manifest.test.js ties them). */
export const DEFAULTS = {
  [CONFIG.PROVIDER]: 'plivo',
  [CONFIG.MAX_PER_DAY]: 20,
  [CONFIG.MAX_PARTS]: 3,
  [CONFIG.ACCENTS]: 'keep',
};
/** Integer bounds [min, max] of the numeric options. */
export const BOUNDS = {
  [CONFIG.MAX_PER_DAY]: [1, 200],
  [CONFIG.MAX_PARTS]: [1, 10],
};
export const ACCENT_MODES = ['keep', 'simplify'];

/** At most this many numbers in the configured list. */
export const MAX_RECIPIENTS = 10;
/** The window of the daily caps (rolling), in ms. */
export const CAP_WINDOW = 24 * 60 * 60_000;

/** One request, from the first byte to the last byte of the answer. */
export const HTTP_TIMEOUT = 10_000;
/** The answers read are small: anything larger is cut. */
export const MAX_ANSWER_BYTES = 64 * 1024;
/**
 * Scene action budget: the manifest's timeout_seconds (60 s) counts from the
 * moment the scene reaches the action, Gladys' own wait for the connection
 * (up to 15 s) included: 40 s here leave that room.
 */
export const SCENE_BUDGET = 40_000;
/** Test button budget: under the manifest's timeout_seconds (30 s). */
export const BUTTON_BUDGET = 25_000;
/** Jobs waiting for their turn (one request in flight at a time). */
export const MAX_QUEUE = 20;

/** Pause after a 429 or a 5xx: Retry-After when given, bounded, growing on repeat. */
export const PAUSE_MIN = 60_000;
export const PAUSE_MAX = 6 * 60 * 60_000;

/** /data: a read taking longer counts as unreadable (read again every 10 s). */
export const LOAD_TIMEOUT = 3_000;
/** /data: read again every 10 s while unreadable; a save never waits longer than this. */
export const STORE_RETRY = 10_000;
export const SAVE_TIMEOUT = 3_000;
export const STATUS_TIMEOUT = 4_000;
export const MAX_STATE_BYTES = 64 * 1024;
/**
 * Spare budget while /data is unreadable or a save fails: a send past it is
 * refused, since its count could not survive a restart. Counted in memory over
 * the same rolling 24 hours (SMS parts).
 */
export const SPARE_SMS = 2;
/** Sends remembered for the cap (at most 200 SMS parts per 24 h). */
export const MAX_SENDS_KEPT = 400;

/**
 * What a request needs before the deadline: the save before it, the request,
 * the save after it, and a margin.
 */
export const SEND_MARGIN = HTTP_TIMEOUT + 2 * SAVE_TIMEOUT + 500;
