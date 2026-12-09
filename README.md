# Plivo / Telnyx SMS for Gladys Assistant

**Unofficial**, not affiliated with Plivo nor Telnyx. Never tested with a real Plivo or Telnyx account
yet: the API format comes from their public documentation (read on 2026-12-03); the tests run against
fake servers built from it.

A Gladys Assistant external integration that sends SMS from your scenes through your own account at
[Plivo](https://www.plivo.com/) or [Telnyx](https://telnyx.com/), chosen in the configuration (one
provider at a time, only its credentials read). Send only: nothing is received.

- One scene action, "Send an SMS (Plivo / Telnyx)": a text, some of the allowed numbers (or all), and
  the outputs `sent`, `not_sent`, `message_ids`, `truncated`.
- Two buttons: "Check the account" (balance, no message) and "Send a test SMS".
- Messages only to the numbers listed in the configuration (international format, 10 at most), read
  again before each request.
- No message at any other time. A cap per rolling 24 hours of billed SMS (1 to 200), kept across a
  restart while `/data` reads and writes (otherwise 2 SMS per 24 hours at most); never a second try of
  a message that may have left; one request at a time; a pause after a 429 or a 5xx; credentials
  refused for sending never used again by a scene.
- Numbers masked in the logs; GSM 7-bit or Unicode chosen per text, with an optional "simplify
  accents" mode and a maximum number of parts per message.

APIs: Plivo `https://api.plivo.com/v1/Account/{auth_id}/Message/` (Basic auth: Auth ID and Auth Token,
[documentation](https://www.plivo.com/docs/messaging/api/message/)); Telnyx
`https://api.telnyx.com/v2/messages` (Bearer API key,
[documentation](https://developers.telnyx.com/api/messaging/send-message)).

Guides: [English](docs/en.md) · [Français](docs/fr.md).

Plivo and its logo are trademarks of Plivo Inc.; Telnyx and its logo are trademarks of Telnyx LLC. This integration is unofficial and is not affiliated with, endorsed or sponsored by Plivo Inc. or Telnyx LLC.

## Development

```bash
npm install
npm test                 # node --test, virtual clock and scripted APIs
npm run lint && npm run format:check
node scripts/mutants.mjs # mutation check of the guards (use memcap)
```

Requires Gladys 5.1.0 or later. Licence: Apache-2.0 (`LICENSE`); notices in
`THIRD_PARTY_NOTICES.md`.
