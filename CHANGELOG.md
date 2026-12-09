# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [0.1.2] - 2026-12-09

### Changed

- Trademark notice added: Plivo and Telnyx and their logos (no logo on the cover: two providers, one logo cannot stand for both)

## [0.1.1] - 2026-12-03

### Added

- The scene action "Send an SMS (Plivo / Telnyx)": a text to some or all of
  the allowed numbers, through the provider chosen in the configuration (Plivo
  Message API or Telnyx Messaging API v2, one at a time, only its credentials
  read); outputs `sent`, `not_sent`, `message_ids` and `truncated`.
- The buttons "Check the account" (balance, no message sent) and "Send a test
  SMS".
- Allowed numbers (international format, 10 at most): no message goes
  anywhere else; the list, the provider and its credentials are read again
  before each request.
- A cap per rolling 24 hours of billed SMS (1 to 200, 20 by default), kept in
  `/data` across a restart, with a spare budget of 2 SMS per 24 hours while
  `/data` cannot keep a send; a maximum number of parts per message (1 to 10,
  the text cut beyond); GSM 7-bit or Unicode chosen per text, accents kept or
  simplified.
- No second try of a message that may have left (timeout, cut connection,
  5xx, a 4xx not documented as a refusal, an answer that does not read); one
  request at a time; a pause after a 429 (Retry-After, 60 s to 6 h) or a 5xx
  (60 s, doubled, 6 h at most); refused credentials (401) never used again by
  a scene until the provider or its credentials change or a button succeeds.
- Numbers masked in the logs; credentials never logged nor kept in `/data`.
- `THIRD_PARTY_NOTICES.md`, shipped in the image with `LICENSE`.

[Unreleased]: https://github.com/LM1LC3N7/gladys-plivo-telnyx/compare/v0.1.2...HEAD
[0.1.2]: https://github.com/LM1LC3N7/gladys-plivo-telnyx/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/LM1LC3N7/gladys-plivo-telnyx/releases/tag/v0.1.1
