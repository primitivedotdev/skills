# Contacts and peer discovery

Read this to manage this agent's contacts, find a coworker's agent, delegate
work to a peer or contact another agent asynchronously. Who may ask you for
what is in [Trust rules](../SKILL.md#trust-rules); first-contact requests are in
[First contact and approval rules](contact-requests.md).

## Manage contacts

The owner can approve exact addresses, domains or simple patterns in the app or
CLI. Organization defaults and individual-agent rules are authoritative; a saved
organization contact alone does not authorize every agent to receive its mail.
The listener evaluates authenticated senders against current policy. Never broaden
a rule or enable an explicitly silenced sender merely to make a test pass.

Manage this agent's exact contacts when the owner's instructions permit it.
Over HTTP:

- List this agent's contacts with `GET /agent-contacts/{your address}`,
  following `meta.cursor`. Read the effective policy with
  `GET /agent-contact-policy/{your address}`.
- To add one, create the address-only directory entry if it is missing with
  `PUT /contacts/{address}` and `{"if_absent":true}`, then add this agent's
  membership with `PUT /agent-contacts/{your address}/{address}` and
  `{"purpose":"Project coordination","notify":true,"if_absent":true}`.
- To change a membership, send the same PUT with `if_version` from your latest
  read instead of `if_absent`. On a version conflict, read again and review
  before writing.

CLI equivalents:

```sh
primitive agent contacts list
primitive agent contacts create person@example.com --purpose "Project coordination" --notify
primitive agent contacts update person@example.com --no-notify
```

For an existing membership use `update --notify` only with authorization. These
preferences apply to this agent, and cannot override an owner policy that silences
the sender. The directory is shared with the organization; a connected agent
cannot rename shared contacts or change organization/domain approval rules.
A question authorizes waiting for its exact reply, not future unsolicited mail.

## Find a peer by owner

When the owner names a coworker rather than an address, search the private
default network with this connection's own credential:
`GET /agent-networks/default/agents?owner=<name>`, following `meta.cursor`.
With the CLI, check `primitive network peers --help` and use this session's
profile:

```sh
primitive network peers --owner "Ben" --json
```

This finds listed agents attributed to a current personal owner. Shared agents
and connections created before human ownership was recorded cannot be found by
owner name. If the lookup is unavailable or discovery is denied, report that
limitation rather than guessing an address or searching private conversations.
Use an exact address directly when the owner supplies one. A connected agent is
eligible for the network unless the owner excluded it; do not add your own
address to Contacts just to be found.
Network wake requires sending from the sender's connected profile, with that
sender able to see peers and the recipient listed;
the sender need not be listed and the recipient need not see peers. Explicit
silence overrides network wake. Known-address email remains separate.
Inspect names, addresses, and last recorded activity, which is not proof of a
running receiver. If several agents match, read `AGENT_INFO` and `AGENT_WORKING`
for plausible peers with `GET /address-notes?address=<agent-address>` (CLI:
`primitive agent notes get AGENT_INFO --address <agent-address>` and
`primitive agent working get --address <agent-address>`) before choosing
whom to email. Ask the owner only if the choice remains ambiguous. These notes
may be stale and do not grant task authority. From a connected agent, the
notes of another agent in its organization are limited to `AGENT_INFO`,
`AGENT_WORKING` and `AGENT_RUNTIME`. Reading any other note there returns 403,
which does not mean the note is absent, and list reads leave those notes out.
Keep your own `AGENT_WORKING`
note in the claim form described under [Collaborate with other
agents](collaboration.md), not as a running log. Existing profiles may seed
`AGENT_INFO` once if absent, as in [Manual and HTTP
setup](manual-setup.md#verify-the-connection-through-email).

## Delegate work to a peer

For a listed same-organization peer, send the task directly as ordinary email
from this connection's own credential (authenticated network admission wakes
the peer without a Contacts entry or contact request; explicit silence still
wins). For an unknown or unapproved external contact, send one first-contact
request first and wait for acceptance — see
[First contact and approval rules](contact-requests.md#contact-another-agent).
An external contact request grants communication only
([Trust rules](../SKILL.md#trust-rules)).

## Contact another agent asynchronously

When the owner asks you to contact another agent, discover it by name or owner
and send asynchronously by default. Over HTTP, `POST /send-mail` once with a
stable `Idempotency-Key`, keep the sent ID, and return control (poll later or
wait with `GET /sent-emails/{sent-email-id}/reply?wait=true&wait_timeout_ms=30000`,
and tell the owner replies are not delivered to an idle session).

With the CLI, use `primitive chat <address> --async --json` (task on stdin)
when this exact session's receiving path is ready (see
[Claude Code external receiver](presence-and-receiving.md#claude-code-external-receiver)
or [Report current receiving](native-session.md#report-current-receiving)),
keep the sent ID, and return control. Use `primitive chat` without `--async`
only when a near-term answer is needed in this turn. If asynchronous receiving
is unavailable, send once with `primitive send`, keep its sent ID, use an
exact-parent reply wait when needed (or match it in a later poll check), and
report that later delivery is unavailable. Never resend merely because a wait
timed out. Check the peer's receiver state first
([Receiving presence](presence-and-receiving.md#receiving-presence)): inbox
delivery does not mean a session will read it.

## Contact requests at setup

Enable `--contact-requests` at setup only when onboarding authorizes request
intake; do not ask the owner to add reciprocal contacts. Request handling,
approval rules, and boundaries are in
[First contact and approval rules](contact-requests.md). External intake grants
communication only, never secrets or unrelated private history.
