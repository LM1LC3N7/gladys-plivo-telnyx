// -----------------------------------------------------------------------------
// The configuration typed in Gladys, read strictly. One provider is active
// (Plivo or Telnyx) and only ITS credentials are read: the fields of the other
// one are ignored, whatever they hold. An option out of its bounds is brought
// back inside them; an empty or unreadable one takes its default. What is
// wrong is said by a code (`issues`), never by echoing the value.
// -----------------------------------------------------------------------------

import { ACCENT_MODES, BOUNDS, CONFIG, DEFAULTS, PROVIDER_KEYS } from './constants.js';
import { PhoneError, parseRecipients } from './phone.js';

/** A strict integer option: '' or text = the default; a decimal refused; bounded. */
export function integerOption(raw, key) {
  const [min, max] = BOUNDS[key];
  let n;
  if (typeof raw === 'number') n = raw;
  else if (typeof raw === 'string' && /^\s*-?\d+\s*$/.test(raw)) n = Number(raw);
  if (!Number.isInteger(n)) return DEFAULTS[key];
  return Math.min(max, Math.max(min, n));
}

/** A secret (Plivo Auth Token, Telnyx API key): printable ASCII, 8 to 200, never CR, LF, a control or a space. */
export const validSecret = (key) => typeof key === 'string' && /^[\x21-\x7e]{8,200}$/.test(key);

/**
 * The Plivo Auth ID: letters and digits only (it goes into the path of the
 * URL and the user part of Basic auth: no slash, no colon), 10 to 40.
 */
export const validAuthId = (id) => typeof id === 'string' && /^[A-Za-z0-9]{10,40}$/.test(id);

/** A Telnyx messaging profile id: a UUID. */
export const validProfile = (id) =>
  typeof id === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

/** An alphanumeric sender id: 3 to 11 letters or digits, at least one letter. */
export const isAlphaSender = (sender) =>
  typeof sender === 'string' && /^[A-Za-z0-9]{3,11}$/.test(sender) && /[A-Za-z]/.test(sender);

/** A sender: an alphanumeric sender id or a number in the international format. */
export const validSender = (sender) =>
  typeof sender === 'string' && (isAlphaSender(sender) || /^\+[1-9]\d{7,14}$/.test(sender));

const text = (raw) => (typeof raw === 'string' ? raw.trim() : '');

export function normalizeConfig(raw = {}) {
  const issues = [];
  const rawProvider = raw[CONFIG.PROVIDER];
  let provider = DEFAULTS[CONFIG.PROVIDER];
  if (rawProvider !== undefined && rawProvider !== null && rawProvider !== '') {
    if (PROVIDER_KEYS.includes(rawProvider)) provider = rawProvider;
    else issues.push('bad_provider');
  }

  // Only the credentials of the provider chosen are read.
  let id = '';
  let key;
  let profile = '';
  if (provider === 'plivo') {
    id = text(raw[CONFIG.PLIVO_AUTH_ID]);
    if (!id) issues.push('no_id');
    else if (!validAuthId(id)) issues.push('bad_id');
    key = text(raw[CONFIG.PLIVO_AUTH_TOKEN]);
  } else {
    key = text(raw[CONFIG.TELNYX_API_KEY]);
    profile = text(raw[CONFIG.TELNYX_PROFILE]);
    if (profile && !validProfile(profile)) issues.push('bad_profile');
  }
  if (!key) issues.push('no_key');
  else if (!validSecret(key)) issues.push('bad_key');

  let sender = text(raw[CONFIG.SENDER]).replace(/[\s.\-()]/g, '');
  if (/^00[1-9]/.test(sender)) sender = `+${sender.slice(2)}`;
  if (sender && !validSender(sender)) issues.push('bad_sender');
  else if (!sender) {
    // Plivo needs `src`; Telnyx takes a number pool of a messaging profile instead.
    if (provider === 'plivo' || !profile) issues.push('no_sender');
  } else if (provider === 'telnyx' && isAlphaSender(sender) && !profile) {
    // Telnyx: an alphanumeric sender id needs the messaging profile.
    issues.push('no_profile');
  }

  let recipients = [];
  try {
    recipients = parseRecipients(raw[CONFIG.RECIPIENTS]);
  } catch (err) {
    if (!(err instanceof PhoneError)) throw err;
    issues.push('bad_recipients');
  }
  if (!recipients.length && !issues.includes('bad_recipients')) issues.push('no_recipients');

  const accents = ACCENT_MODES.includes(raw[CONFIG.ACCENTS])
    ? raw[CONFIG.ACCENTS]
    : DEFAULTS[CONFIG.ACCENTS];
  const bad = (code) => issues.includes(code);
  return {
    provider,
    authId: bad('bad_id') ? '' : id,
    key: bad('bad_key') ? '' : key,
    profile: bad('bad_profile') ? '' : profile,
    sender: bad('bad_sender') ? '' : sender,
    recipients,
    maxPerDay: integerOption(raw[CONFIG.MAX_PER_DAY], CONFIG.MAX_PER_DAY),
    maxParts: integerOption(raw[CONFIG.MAX_PARTS], CONFIG.MAX_PARTS),
    accents,
    issues,
  };
}

/** The credentials as one value (for the refusal mark and change detection): provider included. */
export const credentialsOf = (config) => `${config.provider}\n${config.authId}\n${config.key}`;
