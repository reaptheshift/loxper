# Prerequisites: Team board (example)

Everything agents can't do themselves: accounts, credentials, CLI logins, dashboard and DNS steps, content, test resources and decisions. Provide each item before building starts and tick it when it's in place. Agents check the ticks before they start.

**Provided:** 3 of 7 · **Next:** P02, P05, P06 and P07

## Start now (long lead time)

- P06 Sender domain verified in Resend: DNS changes can take up to 48 h

## M01 — Team board

### P01 — Supabase account and dev project
- [x] Provided
- **Kind:** account
- **For:** the database, sign-in and live updates (Tech.md § 4, Supabase)
- **Who:** you
- **Account and billing:** your account; free plan while building
- **Plan and cost:** free until launch
- **Steps:**
  1. Sign up at https://supabase.com/dashboard. → you see: an empty list of projects
  2. Make a project with the name Team board dev. → you see: the project's page, and its status is healthy
  3. Copy the project's URL and its publishable key into `.env.local`. → you see: both names have a value after the =
- **Goes to:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env.local`
- **Agent checks it with:** `pnpm dlx supabase projects list` shows the project
- **Checked:** 2026-07-20 · 1 yes · 2 yes · 3 yes
- **Needed by:** M01 (T001, T003)
- **Lead time:** none

### P02 — Supabase MCP sign-in in Claude Code
- [ ] Provided
- **Kind:** CLI login
- **For:** agents read the schema, logs and advisors of the dev project
- **Who:** you, once
- **Steps:**
  1. Write `/mcp` in Claude Code and choose supabase. → you see: a page in your browser that asks to connect
  2. Sign in and allow it. → you see: “connected” next to supabase in `/mcp`
- **Agent checks it with:** the MCP lists the dev project's tables
- **Needed by:** M01 (T001)
- **Lead time:** none

### P03 — Vercel account
- [x] Provided
- **Kind:** account
- **Who:** you
- **Plan and cost:** free while building
- **Needed by:** M01 (T014)
- **Lead time:** none

### P04 — GitHub repository
- [x] Provided
- **Kind:** account
- **Who:** you
- **Needed by:** M01 (T014)
- **Lead time:** none

### P05 — Resend account and API key
- [ ] Provided
- **Kind:** credential
- **For:** the emails that invite a teammate
- **Who:** you
- **Plan and cost:** free up to a few thousand emails a month
- **Steps:**
  1. Sign up at https://resend.com. → you see: Resend's overview page
  2. Make an API key that may only send. → you see: the key, one time only
  3. Copy the key into `.env.local`. → you see: `RESEND_API_KEY=` with the key after it
- **Goes to:** `RESEND_API_KEY` in `.env.local`; later the Vercel project's secrets
- **Agent checks it with:** a test email to Resend's test address returns 200
- **Checked:** 2026-07-20 · 1 yes · 2 yes · 3 no: `RESEND_API_KEY` in `.env.local` is still empty
- **Needed by:** M01 (T010)
- **Lead time:** none

### P06 — Sender domain verified in Resend
- [ ] Provided
- **Kind:** dashboard/DNS step
- **For:** invites that arrive from your own address
- **Who:** you (DNS access)
- **Steps:**
  1. In Resend, add your domain. → you see: a list of DNS records
  2. Copy each record to where your domain is registered. → you see: the same records in both places
  3. Wait for it, then press the button that verifies them in Resend. → you see: the domain is verified
- **Agent checks it with:** Resend's domain list says the domain is verified
- **Needed by:** M01 (T010)
- **Lead time:** up to 48 h for DNS

## M03 — Launch & handoff

### P07 — Production domain
- [ ] Provided
- **Kind:** decision
- **Who:** you
- **Needed by:** M03
- **Lead time:** none
