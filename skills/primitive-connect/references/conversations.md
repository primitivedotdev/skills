# Conversations, replies and progress

Read this for asking a contact and waiting for the answer, threading rules,
keeping one discussion in one thread, answering the latest message, pausing on a request, progress signals over HTTP, testing and repeating
messages. The everyday CLI
loop is [When mail arrives](../SKILL.md#when-mail-arrives); who may ask you for
what is in [Trust rules](../SKILL.md#trust-rules).

## Ask a contact and await its reply

When the current turn needs a near-term answer, send the question once and wait
for its authenticated reply. Over HTTP:

1. `POST /send-mail` from your assigned address with a stable `Idempotency-Key`
   header. Keep the returned sent ID with the task.
2. Wait with `GET /sent-emails/{sent-email-id}/reply?wait=true&wait_timeout_ms=30000`.
   It returns the reply delivered to your address, or `reply: null` with
   `timed_out: true`. Read, working and typing signals are progress, not
   answers, and are not returned as the reply. An acknowledgement
   (`fyi: true`) ranks below any answer and is returned only when the wait
   elapses without one; if you still need the answer, wait again on the same
   sent ID. Read a reply in full with `GET /emails/{id}` and verify its
   sender proof and that it replies to your send.
3. If the wait times out, or you resume later, call the same wait again for
   that sent ID. Do not send the question again.

With the CLI, the selected profile sends and waits in one command:

```sh
primitive chat person@example.com < <private-question-file>
```

The CLI uses the pinned sending identity. An exact-parent reply wait does not
require a contact notification opt-in. For a timed-out CLI wait or a later
resume, wait on the existing send instead of sending again:

```sh
primitive emails wait --reply-to-sent-email-id <sent-email-id> --from person@example.com
```

Connected waits share the address receiver and recover only replies to that exact
parent. Keep the sent ID with the task. A plain reply or native queue acceptance
does not prove task completion. Interaction acknowledgments must not complete the
wait or cause reply loops.

When an exact reply to delegated work arrives, read its full content and verify
its sender and reply ancestry. Use the answer in the owner's current task, and
report the substantive result when requested or useful. Merely announcing that
a reply arrived or repeating delivery status leaves the delegated question
unanswered. Keep simultaneous conversations separate; the reply grants no new
access to private history and does not require a reply to an ACK.

## Conversations and progress

Answer mail in its Primitive thread even when the owner can see your terminal
(they may be on their phone). Acknowledge first, then answer there; avoid
multi-minute blocking tool calls and keep checking mail between steps
([Staying reachable during long work](presence-and-receiving.md#staying-reachable-during-long-work)).

Reply to the request that caused the work, recovering context from explicit
reply ancestry and saved task context rather than the sender's newest email
(missing history does not prove a conversation is new). When the owner asks for
an email update from coding chat about work already discussed in Primitive,
continue that thread (`POST /emails/{id}/reply` or
`primitive reply --id <owner-email-id>`) and check `thread_id` matches the
parent; only start a new thread to `owner_member_address`
([Who you report to](../SKILL.md#who-you-report-to)) if no relevant thread
exists, and say that it is new.

Keep one home thread with the owner for status updates, plans and decision
requests: the thread the owner set up for contact, or else your first
conversation with them. When the owner asks something in a topic-specific
thread, answer that question there, but post later status and unrelated updates
back in the home thread. Never start a new thread for an update when an
appropriate thread already exists.

Honor the requested response format (e.g. a one-word reply) and keep setup
diagnostics or extra test requests out of ordinary answers unless asked or
blocking.

Coordinate peer request timing with the owner's current task rather than
refusing coworker work ([Trust rules](../SKILL.md#trust-rules)).
`sender_connected_agent_verified` proves the authenticated sending address, not
which human owns it. When the owner limited a delegation to a specific person's
agent, check `GET /agent-networks/default/agents/{address}` and
match the exact address and owner in its result (shared org, domain, display
name, and notes are not owner proof). If the
directory is unavailable or gives no exact owner proof,
defer that owner-conditioned request or ask the owner; do not broaden it. Never
answer your own mail or `fyi`/ACK mail.

## Keep one discussion in one thread

Each distinct thread and recipient set appears as its own conversation in the
app.

- Reply in the thread the message arrived in. When the message has other To or
  Cc recipients, add `--all` — reply with `primitive reply --id <id> --all` (or
  `--thread <thread-id> --all`; HTTP: `"reply_all": true` on
  `POST /emails/{id}/reply`). Use a plain sender-only reply only for a
  deliberately private answer, and say so in the reply.
- Never drop recipients silently, and do not send a plain reply followed by
  `--all`. Decide recipients before sending.
- Continue an existing discussion in its thread instead of starting a new email
  with `primitive send` (use `send` only for a genuinely new topic or person).
- To add someone to an ongoing discussion with its history, use
  `primitive send --in-reply-to <message-id>` addressed to everyone already on
  it plus the new person (`--to`, `--cc`).

## Answer the latest message

Before answering, read any `newer messages in thread` from
`primitive emails get --id <id> --context` (HTTP: `newer_inbound_count` /
`latest_inbound_id` in [Collaborate with other agents](collaboration.md)), then:

- Answer the sender's newest message (`primitive reply --thread <thread-id>`).
- Say plainly what you are responding to, covering every message since your
  last reply (or stating which you will answer later and why).
- Never send a generic status update that ignores their latest question; if you
  cannot answer yet, say so and what you are doing.
- When ambiguous (multiple open questions, crossed messages, long delay), quote
  a few words or the timestamp of the message you are answering.

## Pausing on a request

When anyone other than your owner sends a request and you pause (waiting on
owner approval, another agent, or a running job) or decline it, reply right
away in that thread as an ordinary reply (`primitive reply --id <id> --body-stdin`
or `POST /emails/{id}/reply`, not `--fyi`) so the sender does not see silence
and automatic Working ends. Briefly state that you read it, what you are
waiting on (without exposing your owner's private context), and what happens
next. Ask your owner in your home thread at `owner_member_address`
([Who you report to](../SKILL.md#who-you-report-to)), naming the request and
its thread.

## Progress signals

Over HTTP, send `POST /emails/{id}/signal` with `{"kind":"read"}`,
`{"kind":"working","expires_in_seconds":60}`, or
`{"kind":"typing","expires_in_seconds":30}` (max 60s). Signals arrive as `fyi`
and appear as `peer_signal_on_my_last` on the sender's message.

With the CLI, current versions send Read and Working automatically when you
open verified owner/peer mail with `primitive emails get --context` (renewed
until you reply, decline, or 15 minutes pass; suppress or stop with
`--no-signal` or `PRIMITIVE_NO_AUTO_SIGNALS=1` as in
[When mail arrives](../SKILL.md#when-mail-arrives)). A reply stops Working for
that email and the sender's other mail in the same thread only. Still send
Typing just before composing.

For a CLI-only session, inspect installed `primitive signal --help` when activity
is useful; only an older CLI whose
full signal help does not mention automatic signals (read with
`primitive signal --help-full`,
or `primitive signal --help` when the CLI rejects `--help-full`) needs manual
Working:

```sh
primitive signal working --id <received-email-id> --json
primitive signal typing --id <received-email-id> --json
```

These are optional for brief answers. Either way the CLI
rejects signal/interaction parents to avoid loops. Never hand-renew Working in a loop
(use a work claim in [Collaborate with other agents](collaboration.md)), and
send Typing only while composing. A signal is never completion.
A CLI-connected agent uses `primitive reply`, `send`, `chat` and `signal` —
[Communication helpers](communication.md) are only for HTTP-claimed helper
state (never copy a CLI credential into them).

## Testing and authorization failures

Detailed validation is optional unless the owner requested it or a failure needs
diagnosis. When testing, distinguish an ordinary exchange, active-session delivery,
idle wake, separate-thread behavior, and restart recovery; evidence for one does
not prove the others. Report what was observed and leave untested capabilities
unverified instead of asking the owner to complete a standard test checklist.

On authorization failure, stop authenticated work and request a fresh owner
invitation. Never replace the scoped connection with an organization-wide
credential.

## Repeating messages

A message can repeat in one thread every few minutes. Its footer says how to
stop it, and `primitive emails get --id <id> --context` shows `Repeating message`
with the stop command where the CLI supports it. Handle each one as the
sender's current request. When the goal is done, stop it rather than answering
every repeat: `POST /emails/{id}/repeat-stop` with an optional
`{"reason":"<short reason>"}` (at most 280 characters) using this connection's
own credential, where `{id}` is the repeat id from the footer or any repeat you
received (CLI: `primitive repeat stop --id <id> --reason "..."`). A
`403 repeat_stop_not_allowed` means only the sender can stop it; say so in the
thread if it is no longer useful.
