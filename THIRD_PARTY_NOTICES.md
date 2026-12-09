# Third-party notices

This integration is licensed under the Apache License 2.0 (see `LICENSE`). Its
code is its own: no third-party code is copied or ported.

## Plivo Message API and Telnyx Messaging API v2

At run time the integration calls ONE of two services, the one chosen in the
configuration, with the credentials of the user's own account there:

- Plivo: `https://api.plivo.com/v1/Account/{auth_id}/Message/` to send an SMS
  and `https://api.plivo.com/v1/Account/{auth_id}/` to read the balance
  (HTTP Basic auth, Auth ID and Auth Token);
- Telnyx: `https://api.telnyx.com/v2/messages` to send an SMS and
  `https://api.telnyx.com/v2/balance` to read the balance (Bearer API key).

The request and answer formats come from the public documentation
(`https://www.plivo.com/docs/messaging/api/message/` and
`https://developers.telnyx.com/api/messaging/send-message`, read on
2026-12-03); no SDK nor code of either is used, copied or shipped. Using the
APIs is subject to the terms of the user's accounts. "Plivo" and "Telnyx" are
names of their owners, used here only to say which service is called.

## Runtime dependency

- `@gladysassistant/integration-sdk` (Apache-2.0), the Gladys SDK.

## Trademarks

Plivo and its logo are trademarks of Plivo Inc.; Telnyx and its logo are trademarks of Telnyx LLC. This integration is unofficial and is not affiliated with, endorsed or sponsored by Plivo Inc. or Telnyx LLC.
