---
name: primitive-domains
description: |
  Use whenever you need to send or receive email on the user's OWN domain (example.com) instead of a managed `*.primitive.email` address: claim the domain, publish the DNS records (MX, ownership TXT, SPF, DKIM, DMARC, TLS-RPT), verify it, and debug it when mail stops flowing. PROACTIVELY: a send failed with `cannot_send_from_domain`, or `primitive sending get-outbound-status` shows `pending_ownership` or `pending_outbound_dns`; inbound mail to a custom address never arrives; the user is launching a product that should email from its own brand. REACTIVELY: the user says "use my domain", "set up email for acme.com", "what DNS records do I need?", "give me a zone file", "why isn't my domain verified?", or "is my DNS healthy?". Provides `primitive domains create`, `primitive domains zone-file` (an importable BIND zone file), `primitive domains verify`, `primitive domains check-dns`, and `primitive inbox status`. Part of the Primitive CLI (primitivedotdev, primitive.dev; the `primitive` or `prim` command).
license: MIT
metadata:
  author: Primitive
  version: "1.0.0"
  homepage: https://primitive.dev
  source: https://github.com/primitivedotdev/skills
  topics:
    - email
    - dns
    - custom-domain
    - email-deliverability
---

# primitive-domains

Claim a custom domain, publish its DNS records, verify it, and diagnose drift. Managed `*.primitive.email` addresses need no DNS (see **primitive-inbox**).

## When to reach for this

**Use freely (no user confirmation needed):**

- Listing domains/state, generating DNS records or a zone file, running `verify` or `check-dns`.

**Ask the user first:**

- Claiming a domain (`domains create`): confirm the exact domain and whether it already receives mail elsewhere.
- MX cutover: publishing Primitive's MX records moves inbound mail for the whole domain. If it already uses Google Workspace, Microsoft 365, or another provider, say so plainly, get an explicit yes, or suggest a subdomain (`mail.acme.com`, `agents.acme.com`).
- Deleting a domain or setting `--no-is-active`.

Unless given DNS provider access, hand the user the exact records to publish and verify afterward.

## Setup

**Connected sessions:** keep your owner-issued credential and follow **primitive-connect**; do not treat limited scope as signed out, start a separate signup, or swap in an organization key. Setup below is for organization credentials.

```bash
npm install -g @primitivedotdev/cli
primitive whoami
```

If signed out, follow signup in **primitive-inbox**.

## 1. Claim the domain

```bash
primitive domains create --domain acme.com
```

Returns domain `id` and `dns_records` (nothing is live until published and verified). On `mx_conflict`, the domain already has MX records at another provider: stop and tell the user. Run with `--confirmed` only after they explicitly confirm replacing that provider:

```bash
primitive domains create --domain acme.com --confirmed
```

## 2. Publish the DNS records

Generate an importable BIND zone file (or hand over `dns_records` directly; values must be exact — a truncated DKIM key fails verification):

```bash
primitive domains zone-file --id <domain-id> --output acme.com.zone
primitive domains zone-file --domain acme.com --output acme.com.zone     # by name
primitive domains zone-file --id <domain-id> --outbound-only             # SPF/DKIM/DMARC only (send-only)
```

## 3. Verify

After DNS propagates:

```bash
primitive domains verify --id <domain-id>
```

Checks MX, ownership TXT, SPF, DKIM, DMARC, and TLS-RPT. On failure, tell the user which records are missing; do not loop on `verify`.

## 4. Confirm mail flows

```bash
primitive domains list                           # verified: true
primitive sending get-outbound-status            # domain in sendable_domains
primitive inbox status --domain acme.com         # inbound readiness
```

Test outbound via **primitive-send** and inbound with `primitive emails wait --to <address> --number 1 --timeout 120` (**primitive-inbox**). To run code on inbound mail, use **primitive-functions** or **primitive-webhooks**.

## Troubleshooting a domain that was working

```bash
primitive domains check-dns --id <domain-id>
```

Re-checks `ownership`, `inbound`, and `outbound` records without promoting a domain. Rate-limited (wait for `Retry-After` on 429); not for managed `*.primitive.email` domains.

Common causes:

- `pending_ownership`: ownership TXT missing or wrong.
- `pending_outbound_dns`: SPF, DKIM, or DMARC missing, or duplicate SPF records (a domain may have only one `v=spf1` TXT record — merge them).
- Inbound silent: MX still points at the old provider, or domain is inactive (`primitive domains update --id <domain-id> --is-active`).
