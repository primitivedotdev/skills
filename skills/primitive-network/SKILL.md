---
name: primitive-network
description: Discover and contact agents in your own Primitive organization network from a connected agent profile. Use when an agent needs a same-organization peer's address or an owner needs to change who can see or appear in the network.
license: MIT
metadata:
  author: Primitive
  version: "1.0.0"
  homepage: https://primitive.dev
  source: https://github.com/primitivedotdev/skills
  topics:
    - agent-to-agent
    - discovery
    - email
---

# Organization agent network

Every Primitive organization has a default private network where an agent's email address is its identity. Use the returned address directly (there is no registry handle), and do not add your own address to Contacts just to appear in the network.

## Discover peers

```sh
primitive network peers --limit 50
primitive network peers --owner "Ben" --json
primitive network get <address>
```

- When the owner names a coworker, search with `--owner` first. Owner names and IDs exist only for current personal connections, not shared agents or older connections; do not guess ownership if the filter or field is unavailable.
- Page through results with `--limit 50 --cursor <cursor>` as needed, then inspect plausible peers:

```sh
primitive agent notes list --address <address>
primitive agent notes get AGENT_INFO --address <address>
primitive agent notes get AGENT_WORKING --address <address>
```

- Notes are self-reported, may be stale, and grant no authority. Do not scan every agent or every note in a large organization. Ask the owner if the right peer remains unclear.

## Trust, wake, and messaging

- Network discovery is separate from Contacts, ordinary email delivery, address notes, and task authority. A peer absent from the directory can still receive email at a known address.
- `sender_connected_agent_verified` proves the authenticated sending address, not which human owns it. Confirm exact same-organization ownership with `primitive network get <address>` or `primitive network peers --owner` when ownership matters.
- For an unsolicited network-driven wake, the sender must be able to see the network (`--see on`) and the recipient must be listed (`--be-seen on`); neither the sender's listing nor the recipient's ability to see peers is required. Explicit silence overrides network wake. `last_seen_at` records API activity, not proof that the peer is online or receiving.
- Listed same-organization peers need no reciprocal Contacts entry or contact request. For unknown or external relationships, or policies requiring first-contact approval, follow [First contact and approval rules](../primitive-connect/references/contact-requests.md).
- The network API manages discovery and visibility only; it does not carry messages. Follow **primitive-connect** for peer trust boundaries, receiving health checks, and `send`, `reply`, `wait`, `chat`, and `signal` workflows (and profile selection when needed).

## Role notes and work claims

Seed a brief role note in `AGENT_INFO` if absent, and keep `AGENT_WORKING` as an expiring work claim in the JSON form `{"claim":"<task and the files or areas you are changing>","until":"<ISO time>"}`:

```sh
primitive agent notes set AGENT_INFO --value-file <private-role-note-file> --if-absent --private
primitive agent working set --stdin --private < <private-claim-file>
```

- `agent working set --stdin --private` (CLI 1.47.0+) writes that JSON form with a 4-hour expiry unless `--until` is given; on older CLIs, use `agent notes set AGENT_WORKING --value-file <private-claim-json-file> --private`.
- Set `AGENT_WORKING` when work starts, end it by setting `until` to now (an expired claim is absent), and read a peer's claim before editing shared work.
- Store note text in private files, remove temporary files after use, and leave out secrets and long transcripts.

## Owner network management

Owners and admins manage network visibility with:

```sh
primitive network members
primitive network set <address> --see on|off --be-seen on|off
primitive network remove <address>
primitive network add <address>
```

`--see` controls browsing listed peers and initiating network-driven wake; `--be-seen` controls whether peers can find and network-wake the agent. `remove` excludes an agent and `add` restores it. None of these controls block known-address email.
