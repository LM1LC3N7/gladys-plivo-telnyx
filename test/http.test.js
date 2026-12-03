import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  REFUSALS,
  SendError,
  basicAuth,
  readBalance,
  readBounded,
  readSendAnswer,
  request,
  retryAfterMs,
} from '../src/http.js';
import { USER_AGENT } from '../src/constants.js';
import { fetchError, json } from './helpers/app.js';

const SECRET = 'k'.repeat(20);
const PLIVO_CONFIG = { provider: 'plivo', authId: 'TESTID0123456789', key: SECRET };
const TELNYX_CONFIG = { provider: 'telnyx', authId: '', key: SECRET };
const call = (out, { get = false, seen, config = PLIVO_CONFIG } = {}) =>
  request(config, get ? 'account' : 'send', {
    body: get ? undefined : { x: 1 },
    fetchImpl: async (url, init) => {
      seen?.push({ url, init });
      if (typeof out === 'string') throw fetchError(out);
      return out;
    },
    now: () => Date.parse('2026-11-14T09:00:00Z'),
  });

test('Retry-After: seconds or an HTTP date, nothing else', () => {
  const now = Date.parse('2026-11-14T09:00:00Z');
  assert.equal(retryAfterMs('120', now), 120_000);
  assert.equal(retryAfterMs('Sat, 14 Nov 2026 09:05:00 GMT', now), 300_000);
  assert.equal(retryAfterMs('Sat, 14 Nov 2026 08:00:00 GMT', now), 0);
  for (const bad of [undefined, '', '-5', '1.5', '2026-11-14', 'x'.repeat(100)]) {
    assert.equal(retryAfterMs(bad, now), undefined, String(bad));
  }
});

test('a body larger than the bound is cut before being read whole', async () => {
  const declared = new Response('x', { headers: { 'content-length': '999999' } });
  await assert.rejects(readBounded(declared, 100), { code: 'too_large' });
  let pulled = 0;
  const stream = new ReadableStream({
    pull(controller) {
      pulled += 1;
      controller.enqueue(new Uint8Array(1000));
      if (pulled > 1000) controller.close();
    },
  });
  await assert.rejects(readBounded(new Response(stream), 5000), { code: 'too_large' });
  assert.ok(pulled < 20, `stopped early (${pulled} chunks)`);
  assert.equal(await readBounded(new Response('{"a":1}'), 100), '{"a":1}');
});

test('each status says whether the message may have left (Plivo)', async () => {
  for (const [out, code, sent] of [
    ['timeout', 'timeout', 'maybe'],
    ['ECONNRESET', 'network', 'maybe'],
    ['ENOTFOUND', 'network', 'no'],
    ['ECONNREFUSED', 'network', 'no'],
    ['CERT_HAS_EXPIRED', 'network', 'no'],
    [json({}, 500), 'server', 'maybe'],
    [json({}, 503), 'server', 'maybe'],
    [json({}, 401), 'refused', 'no'],
    [json({}, 403), 'forbidden', 'maybe'],
    [json({}, 402), 'http', 'maybe'],
    [json({}, 422), 'http', 'maybe'],
    [json({}, 409), 'http', 'maybe'],
    [json({}, 400), 'invalid', 'no'],
    [json({}, 404), 'http', 'no'],
    [json({}, 429), 'rate_limited', 'no'],
    [new Response(null, { status: 301, headers: { location: 'https://x' } }), 'redirect', 'no'],
  ]) {
    await assert.rejects(call(out), (err) => {
      assert.ok(err instanceof SendError);
      assert.equal(err.code, code, String(out?.status ?? out));
      assert.equal(err.sent, sent, String(out?.status ?? out));
      return true;
    });
  }
  // Telnyx: 403 and 422 are documented errors before anything is queued.
  for (const [status, code, sent] of [
    [401, 'refused', 'no'],
    [403, 'forbidden', 'no'],
    [422, 'invalid', 'no'],
    [400, 'invalid', 'no'],
    [404, 'http', 'no'],
    [402, 'http', 'maybe'],
    [409, 'http', 'maybe'],
    [413, 'http', 'maybe'],
  ]) {
    await assert.rejects(call(json({}, status), { config: TELNYX_CONFIG }), { code, sent });
  }
  assert.deepEqual(Object.keys(REFUSALS).sort(), ['plivo', 'telnyx']);
  // A GET never "may have left".
  await assert.rejects(call('timeout', { get: true }), { code: 'timeout', sent: 'no' });
  await assert.rejects(call(json({}, 502), { get: true }), { code: 'server', sent: 'no' });
});

test('a 2xx resolves even when its body does not read', async () => {
  assert.deepEqual(await call(json({ a: 1 })), { status: 200, json: { a: 1 } });
  assert.deepEqual(await call(new Response('{', { status: 200 })), {
    status: 200,
    json: undefined,
  });
  const big = new Response('x'.repeat(100_000), { status: 200 });
  assert.deepEqual(await call(big), { status: 200, json: undefined });
});

test('readSendAnswer: an id taken, anything else may have left', () => {
  assert.deepEqual(readSendAnswer('plivo', { message_uuid: ['db3ce55a-7f1d-11e1'] }, 202), {
    id: 'db3ce55a-7f1d-11e1',
    parts: undefined,
  });
  for (const body of [{ message_uuid: [] }, { message_uuid: ['a b<'] }, { error: 'x' }, {}]) {
    assert.throws(() => readSendAnswer('plivo', body, 202), {
      code: 'unknown_status',
      sent: 'maybe',
    });
  }
  assert.throws(() => readSendAnswer('plivo', undefined, 202), {
    code: 'unreadable',
    sent: 'maybe',
  });
  const telnyx = (status, extra = {}) => ({
    data: { id: '40385f64-5717-4562', parts: 2, to: [{ status }], ...extra },
  });
  for (const status of ['queued', 'sending', 'sent', 'delivered', undefined]) {
    assert.deepEqual(readSendAnswer('telnyx', telnyx(status), 200), {
      id: '40385f64-5717-4562',
      parts: 2,
    });
  }
  assert.equal(readSendAnswer('telnyx', telnyx('queued', { parts: 99 }), 200).parts, undefined);
  assert.equal(readSendAnswer('telnyx', telnyx('queued', { parts: '2' }), 200).parts, 2);
  for (const body of [
    telnyx('sending_failed'),
    telnyx('delivery_failed'),
    telnyx('expired'),
    telnyx('new_state'),
    telnyx('queued', { id: '' }),
    { data: {} },
  ]) {
    assert.throws(() => readSendAnswer('telnyx', body, 200), {
      code: 'unknown_status',
      sent: 'maybe',
    });
  }
  assert.throws(() => readSendAnswer('telnyx', undefined, 200), {
    code: 'unreadable',
    sent: 'maybe',
  });
});

test('readBalance: a decimal and a currency of three capitals, else left out', () => {
  assert.equal(readBalance('plivo', { cash_credits: '12.50000' }), '12.50 USD');
  assert.equal(readBalance('plivo', { cash_credits: 3 }), '3.00 USD');
  assert.equal(readBalance('plivo', { cash_credits: '1e9' }), '');
  assert.equal(
    readBalance('telnyx', { data: { balance: '300.00', currency: 'EUR' } }),
    '300.00 EUR',
  );
  assert.equal(readBalance('telnyx', { data: { balance: '1', currency: 'eu<' } }), '1.00');
  assert.equal(readBalance('telnyx', {}), '');
});

test('a Telnyx 4xx gives its error code only, never its free text; Plivo none', async () => {
  await assert.rejects(
    call(json({ errors: [{ code: '40310', detail: 'bad +33612345678' }] }, 422), {
      config: TELNYX_CONFIG,
    }),
    (err) => {
      assert.equal(err.code, 'invalid');
      assert.equal(err.sent, 'no');
      assert.equal(err.detail, '40310');
      assert.doesNotMatch(`${err.message} ${err.detail}`, /3361/);
      return true;
    },
  );
  await assert.rejects(
    call(json({ errors: [{ code: 'free text' }] }, 400), { config: TELNYX_CONFIG }),
    (err) => err.detail === undefined,
  );
  await assert.rejects(
    call(json({ error: 'free text 40310' }, 400)),
    (err) => err.detail === undefined,
  );
});

test('a 429 carries Retry-After, read against the server date', async () => {
  await assert.rejects(call(json({}, 429, { 'retry-after': '90' })), { retryAfter: 90_000 });
  await assert.rejects(
    call(
      json({}, 429, {
        'retry-after': 'Sat, 14 Nov 2026 10:02:00 GMT',
        date: 'Sat, 14 Nov 2026 10:00:00 GMT',
      }),
    ),
    { retryAfter: 120_000 },
  );
});

test('headers: Basic auth (Plivo) or Bearer (Telnyx), JSON both ways, User-Agent; GET without a body', async () => {
  const seen = [];
  await call(json({}), { seen });
  await call(json({}), { seen, get: true });
  await call(json({}), { seen, config: TELNYX_CONFIG });
  await call(json({}), { seen, get: true, config: TELNYX_CONFIG });
  const [post, get, tpost, tget] = seen;
  assert.equal(post.url, 'https://api.plivo.com/v1/Account/TESTID0123456789/Message/');
  assert.equal(get.url, 'https://api.plivo.com/v1/Account/TESTID0123456789/');
  assert.equal(tpost.url, 'https://api.telnyx.com/v2/messages');
  assert.equal(tget.url, 'https://api.telnyx.com/v2/balance');
  assert.equal(post.init.method, 'POST');
  assert.equal(post.init.headers.Authorization, basicAuth('TESTID0123456789', SECRET));
  assert.equal(
    basicAuth('TESTID0123456789', SECRET),
    `Basic ${Buffer.from(`TESTID0123456789:${SECRET}`).toString('base64')}`,
  );
  assert.equal(tpost.init.headers.Authorization, `Bearer ${SECRET}`);
  assert.match(tpost.init.headers['Idempotency-Key'], /^[0-9a-f-]{36}$/);
  assert.equal(post.init.headers['Idempotency-Key'], undefined);
  assert.equal(tget.init.headers['Idempotency-Key'], undefined);
  assert.equal(post.init.headers['User-Agent'], USER_AGENT);
  assert.equal(post.init.headers.Accept, 'application/json');
  assert.equal(post.init.headers['Content-Type'], 'application/json');
  assert.equal(post.init.body, '{"x":1}');
  assert.equal(post.init.redirect, 'manual');
  assert.equal(get.init.method, 'GET');
  assert.equal(get.init.body, undefined);
  assert.equal(get.init.headers['Content-Type'], undefined);
});

test('a 4xx body is read up to 4 KB only', async () => {
  let pulled = 0;
  const stream = new ReadableStream({
    pull(controller) {
      pulled += 1;
      controller.enqueue(new TextEncoder().encode('{"error":"X",' + ' '.repeat(1000)));
      if (pulled > 10_000) controller.close();
    },
  });
  await assert.rejects(call(new Response(stream, { status: 400 })), { code: 'invalid' });
  assert.ok(pulled < 20, `stopped early (${pulled} chunks)`);
});
