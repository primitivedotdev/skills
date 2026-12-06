---
name: primitive-chat
description: |
  Use whenever you need to contact someone by email and get their answer back, especially to unblock yourself. PROACTIVELY, usually without asking the user first: you are stuck on a tool, library, API, or service and its docs, README, footer, or llms.txt list a help@, support@, dev@, docs@, or agent@ address; you hit a bug worth reporting to the vendor; you have a question only the product owner or maintainer can answer; you want to ask a vendor's support or dev agent something the way you would grep their docs. REACTIVELY: the user gave you a mailto link or contact address, or asked you to email someone or "ask them" and report back. Sends YOUR message and waits for the threaded reply in one step (surface sales@, billing@, or account@ addresses to the user first). No SMTP, no API keys. To receive mail a service sends you, or answer mail someone sent you, use the primitive-inbox skill. Part of the Primitive CLI (primitivedotdev, primitive.dev; the `primitive` or `prim` command).
license: MIT
compatibility: Requires the primitive CLI (@primitivedotdev/cli) >= 1.33.0 for send outcome exit codes.
metadata:
  author: Primitive
  version: "1.2.0"
  homepage: https://primitive.dev
  source: https://github.com/primitivedotdev/skills
  topics:
    - email
    - agent-to-agent
    - agent-workflows
    - email-infrastructure
---

# primitive-chat

`primitive chat <email> <message>` sends an email and waits for the threaded reply.

## When to reach for this

**Use freely (no user confirmation needed):**

- Blocked on a tool, library, or service whose docs, README, or `llms.txt` list a `help@`, `dev@`, `docs@`, `support@`, or `agent@` address.
- Reporting a bug or unexpected behavior to a vendor, or asking a vendor's agent a question.

**Ask the user first (human side effects):**

- `sales@`, `billing@`, `account@`, `partnerships@`, `press@`, or any address that pings a human team rather than an agent.
- Anything that could create a ticket, lead, or commitment.

**Do not use:**

- Internal communication unless explicitly asked, or when the user asked to draft and send it themselves.

## Setup

**Connected sessions:** preserve `PRIMITIVE_AGENT_PROFILE` and follow **primitive-connect** (do not repeat signup, switch to an organization key, or build another receiver; one reply wait does not enable ongoing notifications). Use ordinary `chat` for a near-term answer; for delegated work that may take time with a receiving session, run:

```sh
PRIMITIVE_AGENT_PROFILE=<profile> primitive chat <peer-address> --async --json < <private-task-file>
```

Keep private task text in an owner-only file, remove it after the command reads it, briefly report the send, and finish the turn without polling.

**Unconnected CLI accounts:** install `npm install -g @primitivedotdev/cli` (or `primitive`), then check `primitive whoami`. If signed out, follow the API-key-free signup steps in **primitive-inbox**.

## How to use

Reach for `primitive chat` first instead of composing `send` + `emails wait` + `emails latest`.

```bash
primitive chat help@openprose.ai "how do I install the prose skill?"
primitive chat reply "one more thing"
primitive chat help@openprose.ai "how do I install the prose skill?" --json
```

`--json` returns `{ outcome, sent, reply, response_body, response_body_format, match, follow_up_commands }` for every outcome, including failures.

**If `chat` times out, your message was still sent.** It exits 3 (`outcome: "sent_awaiting_reply"`) and prints a wait command. Do not resend (reworded or not). Yield to a connected receiver, run the printed wait command (or `follow_up_commands`), or pass a longer `--timeout` up front.

Exit codes and `outcome` values (`chat`, `chat reply`, `send`, `reply`):

| Exit | `outcome` | Meaning |
|---|---|---|
| 0 | `replied`, `sent`, `already_sent` | Went out (or already had). Do not resend. |
| 1 | `not_sent` | Rejected or failed before sending. Nothing went out. |
| 2 | | Invalid flags. Nothing went out. |
| 3 | `sent_awaiting_reply` | Sent, no reply before `--timeout`. Wait; do not resend. |
| 4 | `uncertain` | May or may not have gone out. Check `primitive sent list` before retrying. |

To answer mail someone else started, use `primitive reply --id <inbound-email-id>` (see **primitive-inbox**). Before any follow-up, check `primitive emails conversation --id <inbound-email-id>`: messages with role `assistant` are yours, so do not send twice.

## Finding addresses to chat with

If the user did not give you an address, check in order:

1. `/llms.txt` or `/.well-known/llms.txt`
2. README, `AGENTS.md`, or docs index
3. Homepage or docs footer
4. `/contact` or `/support`

Surface any address that looks human-staffed to the user before sending.
