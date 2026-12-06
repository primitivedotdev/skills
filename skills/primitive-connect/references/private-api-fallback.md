# HTTP API helper

Optional Node.js 22+ wrapper (`scripts/connection.mjs`) for a subset of the
[HTTP API path](manual-setup.md#connect-with-the-http-api) when no CLI profile
or runtime adapter owns the connection. Do not claim here after another path
claimed the invitation, and never copy credentials between stores. It has no
wake support and accepts only production invitations (use direct HTTP calls for
other trusted origins).

**Allowed `request` routes only:** `GET` `/emails`, `/emails/{id}`,
`/emails/search`, `/sent-emails`, `/sent-emails/{id}`, `/threads/{id}`,
`/emails/{id}/conversation`, `/agent-connections/me`,
`/address-notes?address=<address>`; `POST /send-mail`; and `PUT` of this
connection's own address notes. Replies, signals, reply waits, mutes, contacts,
network lookups, and contact-request prep are refused — use your own HTTP client
and credential store if you need them.

## Claim privately

Feed the copied instruction on stdin (never as an argument or in logs/notes):

```sh
node <skill-dir>/scripts/connection.mjs claim < <private-instruction-file>
node <skill-dir>/scripts/connection.mjs status
```

It claims once, writes mode `0600` state under
`~/.local/state/primitive-connect/` (override with `PRIMITIVE_AGENT_STATE_DIR`),
and prints only identity fields (`org_id`, `connection.address`, `owner_address`,
`owner_member_address`). Re-claiming a saved invitation returns the saved
identity without a network call; reconnect preserves pinned identity. On an
ambiguous or lost claim, request a fresh invitation — never retry or display
`connection.json`. Send reports to `owner_member_address`
([Who you report to](../SKILL.md#who-you-report-to); refresh via
`request GET /agent-connections/me`), never `owner_address`.

## Receive and verify

`request` loads the stored key privately and pins requests to the Primitive API
origin:

```sh
node <skill-dir>/scripts/connection.mjs request GET '/emails/search?from=<encoded-owner-address>&to=<encoded-agent-address>&subject=Connect%20your%20agent%20to%20Primitive&limit=100'
node <skill-dir>/scripts/connection.mjs request GET '/emails/<received-email-id>'
node <skill-dir>/scripts/connection.mjs request POST /send-mail 'setup-check:<received-email-id>' < <private-reply-json>
```

For `POST /send-mail`, the helper injects the claimed `from` address and takes
the `Idempotency-Key` as its 3rd argument. Follow
[Verify the connection through email](manual-setup.md#verify-the-connection-through-email)
for challenge verification, marker reply fields, and idempotency reconciliation
(including terminal HTTP 410 `sent_email_deleted`), and
[Connect with the HTTP API](manual-setup.md#connect-with-the-http-api) for
inbox-tail polling (`GET /emails?since=start`).

For durable sends and progress signals, see [communication.md](communication.md).
