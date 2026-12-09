# TODO

## Before announcing

- [ ] Test with a real Plivo account and a real Telnyx account: "Check the
      account" (balance), a test SMS, a scene with two allowed numbers, an
      alphanumeric sender (Telnyx with a messaging profile), a number pool
      without sender (Telnyx), a 401 with a revoked key, an empty balance.
- [ ] Test on a real Gladys 5.1+: install, status, the scene action and its
      outputs read by the next action, the two buttons, a switch of provider.
- [ ] Turn on "Private vulnerability reporting" (SECURITY.md points there).
- [ ] Add the `gladys-assistant-integration` topic to publish in the store
      (after the first release: the store validator needs the GHCR image).
- [ ] Store field left out of the manifest: `keywords` (SMS, Plivo, Telnyx,
      text, notification, alert).

## Decisions

- Logo/trademark (2026-12-08): no logo on the cover: two providers share the module and the cover script places one logo only, so none is placed (Telnyx allows its logo, https://telnyx.com/media-kit: unaltered, clear space, black on light; Plivo states no rules, https://www.plivo.com/legal/tos/); owners read in the footers: Telnyx LLC (© Telnyx LLC 2026) and Plivo Inc. (2026 Plivo Inc.).
- Version 0.1.0 set by hand (package.json, lock, manifest, `docker_image`)
  when leaving the template.
- Built on gladys-clicksend (approved, same author): queue, /data, cap, pause,
  refusal fingerprints, spare budget, "may have left", fixed recipients. The
  voice calls of ClickSend are left out (neither provider offers them in the
  SMS API asked for).
- One module, two providers (lot 27 proposal, question 3): `provider` select
  (Plivo by default), one provider at a time. Only the fields of the provider
  chosen are read (`normalizeConfig`): the other's fields may hold anything.
  The Plivo Auth ID is letters and digits only (it goes into the URL path and
  the user part of Basic auth).
- The cap counts the SMS of both providers together (a switch of provider
  does not open a new budget).
- Refused credentials: two 8-bit salted fingerprints of provider + Auth ID +
  secret (labels a and b); during a run, any change of provider or
  credentials lifts the refusal (compared in memory).
- Sender: required for Plivo (`src`; Powerpacks left for later); optional for
  Telnyx when a messaging profile is set (number pool); an alphanumeric sender
  with Telnyx needs the profile (documented). `00` read as `+`. Plivo gets
  `src` and `dst` as digits without `+` (as in its examples), Telnyx E.164.
- "Taken": Plivo, a 2xx with a `message_uuid[0]`; Telnyx, a 2xx with
  `data.id` and `data.to[0].status` absent or queued / sending / sent /
  delivered. Anything else in a 2xx is "may have left" (counted, never sent
  again), `sending_failed` included (the message was created).
- 4xx given back (`REFUSALS`, src/http.js): Plivo 400, 401, 404; Telnyx 400,
  401, 403, 404, 422 (generic error statuses of the Telnyx API reference).
  Every other 4xx is "may have left" (402, a Plivo 403/422, 408, 409, 413…).
  A 429 sends nothing (pause).
- A 400/422 is per recipient (an invalid number): the next numbers are tried;
  401, 403, 429, 5xx, timeouts stop the next ones.
- Telnyx: one `Idempotency-Key` (UUID) per message, never reused (no retry).
- Logs: a Telnyx error code (digits only) is logged; Plivo's `error` is free
  text and never read.
- Balance: Plivo `cash_credits` shown in USD (Plivo bills in US dollars),
  Telnyx `data.balance` with `data.currency`. The balance routes are
  secondary: their 401 never blocks sending, their 403 says nothing either
  way.
- Statuses name UTC times (every country), scene errors are English first.
- No `countries` (worldwide), so `gladys_version: ">=5.1.0"`.
- CI: `timeout-minutes: 30` in both jobs of `.github/workflows/ci.yml` and the
  `COPY LICENSE THIRD_PARTY_NOTICES.md` line of the Dockerfile, as in
  gladys-clicksend.

## To confirm

- [ ] The HTTP status of a Plivo send (202 in practice) and whether Plivo
      answers 402/403 for an empty balance or an unverified destination (both
      are "may have left" here).
- [ ] Whether Plivo answers 429 (no rate limit on the page read), and the
      format of `cash_credits`.
- [ ] Telnyx 401/403/429 answers (not on the send-message page; the generic
      error format `{ errors: [{ code }] }` is assumed).
- [ ] Whether Telnyx refuses a `type: "SMS"` with an alphanumeric sender in
      some countries (the module does not choose for the user).

## Next patch

- Review r1 minors (`_lots/lot27/reviews/plivo-telnyx-r1.md`): Telnyx 400/401/403/404/422 are taken from the error catalogue, not from the send-message page (at most one SMS under-counted, never resent); an entry stays in /data after a late refusal (`src/app.js:604-612`, add a `save()`); Telnyx `parts` can reach 25 while the code stops at 20; the check button can wait behind a send (20 s timeout).
- `test/realclock.test.js`: `budget: 55_000` at ×9600 leaves ~5.7 ms of real time, so under load the first send is refused "time" and the test crashes on `requests[0]` (seen in bird-sms r1 and clickatell r1). Give a real budget (e.g. `6 * 60 * 60_000`) and assert the sends happened before reading them. Test only, no effect on users.
