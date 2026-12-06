---
name: primitive-send
description: |
  Use whenever you need to send an outbound email you will not wait on: a notification, alert, report, receipt, digest, or other transactional message, with HTML or attachments, now or scheduled. PROACTIVELY: a job finished and the user asked to be emailed the result; a file you generated should be delivered; a workflow must notify someone; you need to prove outbound mail works. REACTIVELY: the user says "email this to", "send them the report", "schedule this email", "did my email go out?", or "why did it bounce?". Provides `primitive send` with outcome exit codes (never resend after `sent` or `already_sent`), `primitive sending get-outbound-status` to pick a valid From, `primitive sending permissions` for allowed recipients, `primitive sent list|get` to audit sends, and scheduled sends. To send and wait for the reply, use primitive-chat; to answer received mail, use primitive-inbox. Part of the Primitive CLI (primitivedotdev, primitive.dev; the `primitive` or `prim` command).
license: MIT
metadata:
  author: Primitive
  version: "1.0.0"
  homepage: https://primitive.dev
  source: https://github.com/primitivedotdev/skills
  topics:
    - email
    - transactional-email
    - outbound-email
    - email-infrastructure
---

# primitive-send

One-shot outbound email via `primitive send` with outcome exit codes, scheduling, and delivery audit.

## When to reach for this

**Use freely (no user confirmation needed):**

- Emailing the user or a named recipient a result, file, or summary they asked for.
- Self-testing to your own `*.primitive.email` address, or auditing delivery/bounces.

**Ask the user first:**

- Sending to anyone the user did not name, or to a list of recipients.
- Anything that commits the user (a quote, agreement, or apology).
- Scheduling a send more than a few minutes out: confirm time and time zone.

**Use a different skill instead:**

- Need the recipient's reply: **primitive-chat**.
- Answering received mail: **primitive-inbox**.

## Setup

**Connected sessions:** keep your owner-issued credential and follow **primitive-connect**; do not treat limited scope as signed out, start a separate signup, or swap in an organization key. Setup below is for organization credentials.

```bash
npm install -g @primitivedotdev/cli
primitive whoami        # confirms saved login or PRIMITIVE_API_KEY
```

If signed out, follow signup in **primitive-inbox**. `PRIMITIVE_API_KEY` in the environment overrides the saved login. Never pass an API key on CLI argv (visible in shell history and process listings).

## Before the first send: From and To

Omit `--from` to use `agent@<your-first-verified-outbound-domain>`, or check sendable domains:

```bash
primitive sending get-outbound-status
```

Returns `sendable_domains`, per-domain `status` (`sendable`, `pending_ownership`, `pending_outbound_dns`, `inactive`), and `next_actions`. Non-`sendable` domains need DNS setup in **primitive-domains**.

Check allowed recipients (new accounts cannot send to arbitrary external addresses yet):

```bash
primitive sending permissions
```

Rules broadest first: `any_recipient`, `managed_zone` (any `*.primitive.email`, always allowed), `your_domain`, `address` (senders of authenticated mail to you). On `recipient_not_allowed`, nothing went out; do not retry, tell the user.

## Send

Always pass message text via `--body-file` or `--body-stdin` so it stays out of argv, shell history, and process listings. Omitting `--subject` uses the first line of the body.

```bash
primitive send --to alice@example.com --subject 'Weekly report' --body-file ./report.txt
./make-report | primitive send --to alice@example.com --subject 'Weekly report' --body-stdin
primitive send --to alice@example.com --subject 'Invoice' --body-file ./invoice.txt --html-file ./invoice.html
primitive send --to alice@example.com --cc bob@example.com --bcc audit@example.com \
  --subject 'Q3 numbers' --body-file ./q3-note.txt --attachment ./q3.pdf --attachment ./q3.csv
primitive send --to alice@example.com --from 'Acme Alerts <alerts@acme.com>' --subject 'Disk at 91%' --body-file ./alert.txt
```

Add `--wait` (`--wait-timeout-ms`, default 30000) to block until the receiving mail server answers. Self-test both directions by sending to `inbox@<your-managed-domain>.primitive.email` with `--wait`.

## Read the outcome, then stop

Add `--json` for `{ outcome, exit_code, outcome_message, sent, http_status, error, follow_up_commands }` on every outcome, failures included. Branch on the exit code:

| Exit | Outcome | Meaning | Action |
|------|---------|---------|--------|
| 0 | `sent` | Accepted (`status: "queued"` is success). | Stop. Never resend. |
| 0 | `already_sent` | Identical earlier send exists. | Stop. Never resend. |
| 1 | `not_sent` | Rejected (4xx or gate denied). Nothing went out. | Fix `error`, then send once. |
| 2 | (usage) | Invalid flags. Nothing went out. | Fix flags. |
| 4 | `uncertain` | Transport/server error. May or may not have gone out. | Audit `primitive sent list` before any retry. |

Treat every run of `primitive send` as a new email; never re-run "to be sure." On exit 4 (or to explain a bounce or `gate_denied`), audit first:

```bash
primitive sent list --limit 10
primitive sent list --q 'Weekly report'        # substring over subject, body, sender, recipients (3+ chars)
primitive sent list --status bounced
primitive sent get --id <sent-email-id>        # full record + receiver SMTP response
```

## Schedule for later

Scheduled sends use `primitive sending send --body-file ./scheduled.json`. `scheduled_at` must be ISO 8601, in the future, and <= 30 days out; incompatible with `wait` and attachments.

```bash
command cat > scheduled.json <<'JSON'
{
  "from": "alerts@acme.com",
  "to": "alice@example.com",
  "subject": "Reminder: review due",
  "body_text": "The review is due tomorrow.",
  "scheduled_at": "2026-10-01T09:00:00-07:00"
}
JSON
primitive sending send --body-file ./scheduled.json
primitive sending reschedule --id <sent-email-id> --scheduled-at 2026-10-02T09:00:00-07:00
primitive sending cancel --id <sent-email-id>
```

Cancel and reschedule only work while `status: "scheduled"`; once sending begins they return `409 not_scheduled`.

## From code instead of the shell

In Node (`@primitivedotdev/sdk`), persist the prepared message and its `idempotencyKey` durably (DB, job row, or outbox) BEFORE calling `client.send`. On an uncertain failure, reload that record and retry with the same key:

```ts
import primitive from "@primitivedotdev/sdk";

const client = primitive.client({ apiKey: process.env.PRIMITIVE_API_KEY! });

// 1. Persist intent first: { key, message, state: "prepared" }.
const record = await outbox.prepare({
  key: `disk-alert-${host}-${date}`,
  message: { from: "alerts@acme.com", to: "alice@example.com", subject: "Disk at 91%", bodyText },
});

// 2. Send with that key; retrying the same record returns the original send.
const sent = await client.send(record.message, { idempotencyKey: record.key });

// 3. Mark sent only after the call returns.
await outbox.markSent(record.key, sent.id);
```

If using **primitive-connect**, its mail helper already keeps this state for you.
