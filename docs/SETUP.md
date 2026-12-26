# Turning on accounts

The app works with none of this. Signed out, everything lives in the browser's
local storage and no account is needed — that is the mode someone gets when
they open a shared link, and it is deliberate. What follows adds sign-in and
sync on top.

Four steps, roughly half an hour. Three of them need you, because they involve
accounts and secrets.

---

## 1. A database

[Neon](https://console.neon.tech) — free tier, no card.

Any Postgres works: the driver is chosen from the host, so a local
`postgresql://localhost:5432/...` uses node-postgres and a Neon URL uses
Neon's WebSocket pool. That means you can develop against a local database
without signing up for anything.

1. Create a project. Any region near you.
2. Copy the **pooled** connection string (it has `-pooler` in the host).
3. Put it in `.env.local` as `DATABASE_URL`.

Then create the tables and check them:

```bash
npm run db:migrate
```

```bash
npm run db:verify
```

`db:verify` lists the thirteen tables the app expects and says which are
missing. Run it any time sync misbehaves and you want to know whether the
database or the app is at fault. It never prints the password.

The migration in `drizzle/` is committed, so this applies exactly what the
tests ran against — no schema drift between your database and CI.

---

## 2. A secret for Auth.js

```bash
openssl rand -base64 32
```

Put it in `.env.local` as `AUTH_SECRET`. It signs session cookies, so treat it
like a password and use a different one in production.

---

## 3. Google sign-in

[console.cloud.google.com/apis/credentials](https://console.cloud.google.com/apis/credentials)

1. Create a project if you have none.
2. **OAuth consent screen** → External → fill in the app name and your email.
   While it is in "Testing" only accounts you list can sign in, which is
   useful while you are trying it. Publish it when you want to share it.
3. **Credentials** → Create credentials → OAuth client ID → Web application.
4. Authorised redirect URIs — add both:
   - `http://localhost:3000/api/auth/callback/google`
   - `https://YOUR-DOMAIN/api/auth/callback/google`
5. Copy the client ID and secret into `AUTH_GOOGLE_ID` and
   `AUTH_GOOGLE_SECRET`.

---

## 4. Microsoft / Outlook sign-in — currently not worth it

**Skip this.** Google sign-in is enough, and Microsoft now charges a toll to
get in the door. Recorded here so the next person does not spend an evening
discovering it.

Microsoft has closed the three routes a student would take:

- **Registering an app outside a directory** is deprecated. The Entra admin
  centre says so plainly: "The ability to create applications outside of a
  directory has been deprecated."
- **Creating your own free tenant** is no longer free. Microsoft's own
  documentation: *"Only paid customers can create a new Workforce tenant in
  Microsoft Entra ID. Customers using a free tenant, or a trial subscription
  won't be able to create additional tenants."* The app-registration
  quickstart lists "an Azure account that has an active subscription" as a
  prerequisite.
- **A university tenant** will refuse you. Students are not Application
  Developers in their university's directory, which is why a `.edu` login
  returns "you don't have access". That is the university's policy and the
  right one.

A personal Outlook account that has ever been invited to someone's
organisation will offer to register the app *in that organisation's
directory*. Do not. It is not your tenant, the administrator can delete your
app without warning, and putting a personal side project in an organisation's
identity directory is not yours to do.

**What this costs you: almost nothing.** Anyone with an Outlook address can
still sign in with Google, and many universities block third-party app consent
on their Microsoft tenants anyway, so a `.edu` Microsoft login would often be
refused by their own IT.

The code is ready if this ever changes: set `AUTH_MICROSOFT_ENTRA_ID_ID` and
`AUTH_MICROSOFT_ENTRA_ID_SECRET` and the button appears by itself. Leave the
issuer blank so it uses the `/common/` endpoint, which admits both
organisational and personal accounts. Redirect URI:
`https://YOUR-DOMAIN/api/auth/callback/microsoft-entra-id`

## 5. Sign in by email, with no domain of your own

For anyone whose email is neither a Google nor a Microsoft account. They type
an address, get a one-time link, and clicking it signs them in. No password is
stored, and no reset flow has to exist.

It sends over plain SMTP, so an ordinary mailbox will do — which matters,
because the mail APIs (Resend, Postmark, SendGrid) all refuse to deliver to
anyone but you until you have verified a domain you own. Gmail will send to
anybody, free, at up to roughly 500 messages a day.

1. Switch on 2-Step Verification at
   [myaccount.google.com/security](https://myaccount.google.com/security).
   App passwords do not exist without it.
2. Generate one at
   [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords).
   You get sixteen characters. They are shown once.
3. Set `AUTH_EMAIL_USER` to the Gmail address and `AUTH_EMAIL_PASSWORD` to
   those sixteen characters — never the account password. Treat it like a
   password: it is one, scoped to sending mail.
4. `AUTH_EMAIL_HOST`, `AUTH_EMAIL_PORT` and `AUTH_EMAIL_FROM` are optional and
   default to Gmail's SMTP, sending from `AUTH_EMAIL_USER`.

It needs `DATABASE_URL` too: the one-time token lives in the database, so
without one there is nothing to check the link against. With no mail variables
set, the email box simply does not appear.

Recipients see the mail coming from your own address. To send from something
like `hello@yourdomain`, buy a domain, verify it with a mail API and set
`AUTH_EMAIL_*` to that provider's SMTP instead — nothing in the code changes.

Sending is capped at five links an hour per address. The endpoint takes an
arbitrary address from a stranger, so without a cap one script could use the
app to mail somebody else hundreds of times, and the mailbox suspended for it
would be yours.

## 6. Deploy

```bash
npx vercel
```

Then add every variable from `.env.example` in the Vercel dashboard under
Settings → Environment Variables. Set `AUTH_URL` to the real domain. Redeploy.

Visit `/account`. If a provider's variables are missing, its button simply does
not appear, so you can turn them on one at a time.

---

## How sync behaves

- Local storage stays the source of truth while you work. Nothing waits on the
  network.
- Changes are pushed a few seconds after you stop making them, and immediately
  when you press **Sync now**.
- The server merges rather than overwrites: per record, the later edit wins.
  Work done on a laptop and a phone both survive.
- Signing in for the first time sends whatever the browser already has, so
  progress made before you had an account is kept.
- There are no tombstones. If you clear a problem on one device and another
  device has not synced since, it can come back. Adding deletion records would
  fix it and is not worth the complexity yet.

## What is stored, and what is not

Stored: your name, email and avatar from the provider, and your progress.

Not stored: any password — there is none to store. No access tokens are used
for anything beyond sign-in.

`/account` has a delete button that removes the account and every row attached
to it, by cascade. If you are going to ask other people to sign in, that button
is not optional.
