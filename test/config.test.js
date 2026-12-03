import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  credentialsOf,
  integerOption,
  normalizeConfig,
  validAuthId,
  validProfile,
  validSecret,
  validSender,
} from '../src/config.js';

const SECRET = ['Test', 'Secret', '0123456789'].join('-');
const PROFILE = '4001767e-ce0f-4cae-9d5f-0d5e636e7809';

test('integer options: strict, bounded, defaults on anything else', () => {
  assert.equal(integerOption(50, 'max_sms_per_day'), 50);
  assert.equal(integerOption('50', 'max_sms_per_day'), 50);
  assert.equal(integerOption(0, 'max_sms_per_day'), 1);
  assert.equal(integerOption(-5, 'max_sms_per_day'), 1);
  assert.equal(integerOption(1e9, 'max_sms_per_day'), 200);
  assert.equal(integerOption('', 'max_sms_per_day'), 20, "'' is not 0");
  assert.equal(integerOption(null, 'max_sms_per_day'), 20);
  assert.equal(integerOption(2.5, 'max_sms_per_day'), 20, 'a decimal is refused');
  assert.equal(integerOption('2.5', 'max_parts'), 3);
  assert.equal(integerOption(NaN, 'max_parts'), 3);
  assert.equal(integerOption(11, 'max_parts'), 10);
});

test('Auth ID, secret, profile and sender checks', () => {
  assert.ok(validAuthId('MAXXXXXXXXXXXXXXXXXX'));
  for (const bad of [
    '',
    'short',
    'MA/../x',
    'MA:XXXXXXXXXX',
    'MA XXXXXXXXXXX',
    'é'.repeat(12),
    1,
  ]) {
    assert.ok(!validAuthId(bad), JSON.stringify(bad));
  }
  assert.ok(validSecret(SECRET));
  for (const bad of [
    'short',
    'with space key',
    'line\nbreak-key',
    'clé-accentuée',
    'x'.repeat(201),
  ]) {
    assert.ok(!validSecret(bad), JSON.stringify(bad));
  }
  assert.ok(validProfile(PROFILE));
  assert.ok(!validProfile('4001767e'));
  for (const good of ['MyHouse', 'Home2', '+14155550100']) assert.ok(validSender(good), good);
  for (const bad of ['My House', '12345', 'ab', 'ABCDEFGHIJKL', '+0123456789', '+12']) {
    assert.ok(!validSender(bad), bad);
  }
});

test('Plivo: only its fields are read, trimmed; the Telnyx ones are ignored', () => {
  const c = normalizeConfig({
    provider: 'plivo',
    plivo_auth_id: ' MAXXXXXXXXXXXXXXXXXX ',
    plivo_auth_token: ` ${SECRET} `,
    telnyx_api_key: 'bad key with spaces',
    telnyx_messaging_profile_id: 'not a uuid',
    sender: '0033 6 12 34 56 78',
    recipients: '+33612345678',
  });
  assert.deepEqual(c.issues, []);
  assert.equal(c.provider, 'plivo');
  assert.equal(c.authId, 'MAXXXXXXXXXXXXXXXXXX');
  assert.equal(c.key, SECRET);
  assert.equal(c.profile, '');
  assert.equal(c.sender, '+33612345678', '00 read as +');
  assert.equal(c.maxPerDay, 20);
  assert.equal(c.maxParts, 3);
  assert.equal(c.accents, 'keep');
  assert.equal(credentialsOf(c), `plivo\nMAXXXXXXXXXXXXXXXXXX\n${SECRET}`);
});

test('Telnyx: only its fields are read; the Plivo ones are ignored', () => {
  const c = normalizeConfig({
    provider: 'telnyx',
    plivo_auth_id: 'x:/y',
    plivo_auth_token: 'bad key',
    telnyx_api_key: SECRET,
    telnyx_messaging_profile_id: PROFILE,
    sender: 'MyHouse',
    recipients: '+33612345678',
  });
  assert.deepEqual(c.issues, []);
  assert.equal(c.authId, '');
  assert.equal(c.key, SECRET);
  assert.equal(c.profile, PROFILE);
  assert.equal(credentialsOf(c), `telnyx\n\n${SECRET}`);
  assert.notEqual(
    credentialsOf(c),
    credentialsOf(
      normalizeConfig({ provider: 'plivo', plivo_auth_id: '', plivo_auth_token: SECRET }),
    ),
    'the same secret at another provider is other credentials',
  );
});

test('issues are codes, and a bad value is never kept', () => {
  const bad = normalizeConfig({
    plivo_auth_id: 'a:b',
    plivo_auth_token: 'bad key',
    sender: 'My House!',
    recipients: '0612345678',
  });
  assert.deepEqual(bad.issues.sort(), ['bad_id', 'bad_key', 'bad_recipients', 'bad_sender']);
  assert.equal(bad.authId, '');
  assert.equal(bad.key, '');
  assert.equal(bad.sender, '');
  assert.equal(bad.provider, 'plivo', 'Plivo by default');
  assert.deepEqual(normalizeConfig({}).issues.sort(), [
    'no_id',
    'no_key',
    'no_recipients',
    'no_sender',
  ]);
  assert.deepEqual(normalizeConfig({ provider: 'telnyx' }).issues.sort(), [
    'no_key',
    'no_recipients',
    'no_sender',
  ]);
  assert.ok(normalizeConfig({ provider: 'twilio' }).issues.includes('bad_provider'));
  assert.ok(normalizeConfig({ provider: '__proto__' }).issues.includes('bad_provider'));
  const t = (extra) =>
    normalizeConfig({
      provider: 'telnyx',
      telnyx_api_key: SECRET,
      recipients: '+33612345678',
      ...extra,
    }).issues;
  assert.deepEqual(t({ sender: 'MyHouse' }), ['no_profile']);
  assert.deepEqual(t({ telnyx_messaging_profile_id: PROFILE }), [], 'number pool');
  assert.deepEqual(t({ sender: '+14155550100', telnyx_messaging_profile_id: 'x' }), [
    'bad_profile',
  ]);
  assert.equal(normalizeConfig({ accents: 'simplify' }).accents, 'simplify');
  assert.equal(normalizeConfig({ accents: 'other' }).accents, 'keep');
});
