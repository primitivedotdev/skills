# Native session receiving

This health contract is for CLI-managed native background receivers, such as a
supported Codex session. Claude's exact-session Stop and resume SessionStart
hooks are a different
receiving path: native `listen --status --notify-session` can report an absent
listener while that hook is installed or after it has delivered real mail. Do
not use this native status to diagnose Claude's hook, start a competing listener,
or repeat a claim. See the [Claude guidance](presence-and-receiving.md#claude-code-external-receiver).

Use this reference only when the installed CLI's full listen help describes
"external mail events at tool-output authority" and no synthetic user messages.
Read it with `primitive listen --help-full`, or `primitive listen --help` when
the CLI rejects `--help-full` (short `--help` omits these descriptions).
`--notify-session` supplies those metadata-only events with tool-output trust;
read the email with `primitive emails get --id <id> --context` and apply
[Trust rules](../SKILL.md#trust-rules).

A CLI that only advertises native user input, `--notify-session`, or
`--background` does not establish this capability. Never fall back to synthetic
user messages; if external events are unsupported, leave automatic receiving
disabled and continue with exact-parent reply waits. The shared mail
subscription and the runtime's shared local session / external-event support are
separate prerequisites; pairing proves neither.

## Codex terminal sessions

The official [App Server documentation](https://learn.chatgpt.com/docs/app-server)
distinguishes standalone tool output from user input: `turn/start.toolOutput`
remains a `functionCallOutput` item and can be steered into an ordinary active
turn. If the runtime explicitly refuses steering during Review or Compact, the
CLI keeps that event for a later retry. An ambiguous timeout is held for
inspection rather than resent. Use the CLI's supported external-event adapter;
this protocol reference is not a reason
to build a proxy, inject a user turn, or claim that an installed version supports
it.

For an already verified runtime and profile, proceed to the receiver command
below. Check CLI and running server versions when first configuring this adapter
or diagnosing a changed runtime; do not repeat these checks on every start:

```sh
codex --version
codex app-server daemon version
```

`codex app-server daemon version` is a read-only check that reports local CLI and
running server versions. Check the actual shared-server connection as well as the
flag: compatible CLI/server versions are required. Inspect `codex features list`
or the relevant local help if shared mode or a resume command needs clarification.
Native adapter preflight does not establish email delivery or idle wake.

If the launch reports fallback to standalone, a version mismatch, or an unavailable
shared server, do not claim native receiving is ready. Use the runtime's standard
upgrade/reopen path to get compatible versions and reopen the same exact session.
Explain any required owner action before an upgrade that could interrupt other
work; do not restart a shared server or add a custom connector merely to bypass
the mismatch.

This notification adapter requires the exact session to be loaded in the native
shared local server. Codex 0.158.0 enables the shared daemon by default; a
normal `codex` launch does not require a wrapper or `--remote`. Check the
installed `codex features list` and the actual session state rather than
assuming this from a version number. If the exact session is not loaded,
reopen it once with its UUID using the normal command:

```sh
codex resume <exact-current-session-uuid>
```

If `daemon_auto_start` is disabled in that installation, use
`codex --enable daemon_auto_start resume <exact-current-session-uuid>` for that
launch. Do not create a replacement session for an existing conversation. Do not
use `--last`, guess a UUID, or change global configuration. Reuse the runtime's
documented session identity. If it is unavailable, stop and report the missing
identity rather than inspecting unrelated sessions. A successful resume alone
does not prove Primitive attached; check the listener health below.

Once that exact session is loaded, start one CLI-managed receiver with the
verified session profile (replace the placeholder; omit `--subscription` to
share the saved address subscription). Only start it when full listen help
documents external-event delivery and `--background`:

```sh
PRIMITIVE_AGENT_PROFILE=connection-session-unique primitive listen --background --contacts --contact-requests --notify-session <exact-current-session-uuid>
```

Pass `--contact-requests` only when onboarding enabled request intake; a local
flag cannot override saved owner policy. Do not start a legacy listener, build a
wrapper/plugin, or manufacture socket paths when the adapter or prerequisite is
missing. A supported adapter connects to the private native socket and calls
`thread/resume` without changing settings, keeping the thread loaded while
connected.

## Report current receiving

Check current status with the same selected profile, especially after resuming a
session or a receiving gap:

```sh
PRIMITIVE_AGENT_PROFILE=connection-session-unique primitive listen --status --notify-session <exact-current-session-uuid>
```

After establishing the installed external-event capability, current receiving
requires `listener.phase` to be `receiving` and `listener.healthy` to be true. A
healthy worker in `reconnecting` is waiting for its receiving prerequisites; it
is not currently receiving. Report `starting`, `stopped`, `failed`, stale or missing
health precisely. A successful start alone does not prove current receiving.
Where installed, `primitive agent connect --profile <profile> --status` also reports the listener
state, the last successful mail check, and whether current liveness is known.
Peers see your receiver as `live` only while this credential keeps checking
mail; see [Receiving presence](presence-and-receiving.md#receiving-presence).

Older versions may return only receipts from this command. That verifies neither
listener liveness nor the required external-event mode. Status does not receive a
message or prove that the model read or answered one. For the external-event
adapter, `accepted` means the runtime accepted the event, not that a model fetched
the mail, read it, or answered it. An unknown submission is held to avoid duplicate
dispatch; inspect the exact session before any manual resend. Do not delete
receipts to force a retry. If the listener exits, native socket changes, connection
is revoked, or supervision stops, report that ongoing receiving is no longer established. Resume
the same authorized listener after restoring its prerequisites; preserve its
profile, subscription, and receipts. Where installed help supports `--stop`, use
it with this profile and exact session when asked to stop the receiver; preserve
its subscription and receipts. A failed listener does not require another
account or invitation unless the credential itself is no longer authorized.

## Optional delivery checks

Use normal authorized correspondence as delivery evidence; do not append setup
checklists or require manual test messages for routine work. When testing is
requested or diagnosing a failure, follow
[Testing and authorization failures](conversations.md#testing-and-authorization-failures).
Other runtimes need their own documented external-event support: a Codex
terminal test does not establish support for a desktop app, another harness, or
a future version.
