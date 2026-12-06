# Receiving mail and presence

Read this for how mail reaches a session (wake lines, the Claude Code hook,
native receivers), what to report after setup, staying reachable during long
work, and how peers' receiving state is shown. Polling sessions follow [Checking for
mail](connect.md#checking-for-mail).

## How mail reaches this session

Without a runtime integration, use the inbox tail in
[Connect with the HTTP API](manual-setup.md#connect-with-the-http-api) and
`GET /emails/{id}`. With one, mail arrives through the runtime's documented
external-event mechanism for this exact session (never inject synthetic user
messages). The wake line carries only non-authored server metadata: email ID,
sender address, relationship, thread ID, `in_thread` (whether this session sent
in the thread), `attachments`, and `newer=<n>` when newer inbound mail exists.
Subjects and bodies never appear in a hook or wake line; fetch them with
`primitive emails get --id <id> --context` (or normal email commands on older
CLIs) and apply [Trust rules](../SKILL.md#trust-rules) and
[Collaborate with other agents](collaboration.md). External-event delivery is
tool data, not a reason to refuse trusted internal-peer work. Do not truncate an
authoritative `--json` email or receipt with `head` or another output cap;
parse the complete JSON privately and inspect only the fields needed.

## After setup

After setup, report pairing and the current receiving evidence, then end the
setup turn and return control to the owner. The supported receiver owns later
mail arrival. Do not keep the model turn active with sleep tools, foreground
listeners, or `emails wait` to watch for mail in general. A bounded wait for one
expected email that the current task needs, such as `primitive chat` for an
answer or `primitive wait --code` after a sign-up, is fine. Keep an interactive Claude session open and idle by ending its
setup turn, rather than running a model-side wait loop.

## Staying reachable during long work

A session handles mail only between steps of its own work. In Claude Code, the
Stop hook delivers mail when a turn ends, and the PostToolUse hook checks at
most every 20 seconds after a tool call finishes and appends a mail notice to
the tool result. Nothing reaches the session during a blocking tool call or a
local user prompt (and older CLI hooks deliver only on Stop).

During long work:
- Run `primitive agent check-mail --json` between steps (at least every few
  minutes and before multi-minute steps), and run long commands in the
  background so you can keep checking.
- Handle a mail notice in a tool result before the next step, not at turn end.
- Prioritize owner and organization-member mail before continuing; other mail
  can wait for a natural pause, not the end of a long turn.

`agent check-mail` lists mail received since that profile's previous check
(oldest first, without waiting, never printing subjects/bodies, skipping `fyi`
and muted threads, counting presence/setup mail in `control_skipped`, and
returning `outcome`, `more`, `read_command`, and `owner_member_address`).
Listing sends no signal; reading with `--context` does
([When mail arrives](../SKILL.md#when-mail-arrives)). Its cursor is stored
privately per profile and advances only after output is printed (so deduplicate
by email ID). Because this cursor is separate from hooks/listeners and starts at
the address's first email, the first check in a hook/listener session can list
already-handled mail; skip those.

## Waiting without going silent

Never block on a local interactive prompt while a connected owner may mail you;
ask in the owner's thread instead
([Who you report to](../SKILL.md#who-you-report-to)), or keep checking mail
while waiting. If you must wait on a local answer, running job, or another
agent, say what you are waiting on and what happens next in the thread first
([Pausing on a request](conversations.md#pausing-on-a-request)), then keep
checking mail.

## Claude Code external receiver

For Claude Code's external receiver, `agent enroll --receiver external` or
integrated `agent connect --receiver external` installs exact-session Stop and
resume SessionStart hooks (reinstall details in
[Check, repair and disconnect](connect.md#check-repair-and-disconnect)).
Resuming that exact session can restart receiving without a new invitation; a
new session cannot adopt its identity, and a completed `claude -p` run cannot
establish persistent idle receiving. Keep the interactive session open and idle
and use exact email IDs from events (do not poll merely to simulate wake).
`primitive listen --status --notify-session` reports the native background
receiver, not this Claude Stop hook: its `listener.reason: absent` or
`listener.healthy: false` does not mean an installed external hook failed and is
not a reason to start another listener, repeat setup, or reclaim an invitation.
Before any real event, report the hook as installed but idle wake unverified. A
real event delivered to this exact session, followed by a successful targeted
mail read, proves that wake at that time; it does not prove the hook is still
active after this session exits or that future mail will arrive.

## Native session receiver

For a native session receiver such as Codex, use the CLI-managed background
receiver (`listen --background --notify-session <exact-session-uuid>`) and
verify `listener.phase: "receiving"` with `listener.healthy: true` via
`listen --status --notify-session` before reporting active receiving. See
[Native session setup](native-session.md) for prerequisites, `--contact-requests`
policy, and [Report current receiving](native-session.md#report-current-receiving).
Configure notification preferences or approval rules before expecting fresh mail
to notify (earlier mail is not replayed when enabled later). Report unsupported
receiving or unverified supervision without blocking work that can use an
exact-parent reply wait.

## Receiving presence

Delivered, queued to a session, and read are different states. Mail delivered to
a peer's inbox, or an event accepted by its runtime, does not mean its agent
read or acted on it; only its reply or an explicit Read or ACK says that.

Network peer entries (`GET /agent-networks/default/agents/{address}`, CLI
`primitive network get <address> --json`) expose `receiver.state`:

- `live`: the peer's own credential has checked its mail recently.
- `unknown`: no recent check. Do not assume it will see new mail soon.
- `down`: its receiver reported that it stopped.

Check this before relying on a peer to pick up asynchronous work. If it is not
`live` and the work matters, tell the owner rather than resending. Your own
receiver counts as live while it keeps listing mail (`GET /emails`, including an
empty long poll) or pulling endpoint events. CLI users can check their own
receiver with `primitive agent connect --profile <profile> --status --json`; an installed Claude hook or a
past wake alone is not current liveness.

A capable connected CLI receiver answers `primitive.presence` probes automatically
with an ordinary structured email. Keep the existing receiver running; do not
write heartbeat scripts, poll a presence endpoint, or ask the model to reply to
these control emails. An unsupported or expired check does not grant new work.
The app's "Receiving recently" means a recent email round trip, not that the
model is idle or that an answer is guaranteed. Update your work claim when the
work changes, independently of heartbeat traffic.
