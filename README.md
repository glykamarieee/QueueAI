# Ducq

Queue management for any place with a line: clinics, schools, government offices, banks, shops, restaurants and more. Customers join from a phone, a kiosk or with staff help, and follow their place live.

It is a Next.js site on Vercel with Supabase for data, sign-in and files. All queue rules and permissions are enforced inside the database.

| Read | For |
|---|---|
| [docs/HANDOVER.md](docs/HANDOVER.md) | Feature status, what the owner still has to do, everyday tasks |
| [docs/REFERENCE.md](docs/REFERENCE.md) | Database, roles, ticket states, API |
| [docs/AI.md](docs/AI.md) | How predictions and the assistant work, and their limits |
| [docs/DECISIONS.md](docs/DECISIONS.md) | Free-plan limits, choices, security, known risks |
| [PROJECT_STATUS.md](PROJECT_STATUS.md) | Every task and its status |

## Run it on your computer

You need Node.js 22 or newer. Docker is not needed.

```bash
npm install
npm run dev
```

Create `.env.local` with these names. Never commit this file.

| Name | What it is |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project address |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public key. Database rules limit what it can do |
| `NEXT_PUBLIC_SITE_URL` | Optional. Public address used in emails, for example `https://queue.example.com` |
| `NEXT_PUBLIC_VAPID_KEY`, `VAPID_PRIVATE_KEY`, `PUSH_KEY` | Optional. Needed for alerts when the app is closed, see "Alerts" |
| `EMBED_KEY` | Optional. Needed for search by meaning, see "Assistant" |
| `OLLAMA_URL`, `OLLAMA_MODEL` | Optional. An open model for written answers, see "Assistant" |

To work without a Supabase project, run `npm run stack` and use the two values it prints. It needs PostgREST v14.18 in `.local-stack/postgrest/`; the command shows the download address if it is missing. Emails from this local stack are listed at `http://localhost:54321/test/outbox`.

Run `npm run seed` in a second window to fill the local stack with a sample clinic, six weeks of made-up visits and one account per role. It prints the accounts. It can only reach the database on your computer.

## Accounts and roles

There are two public ways to register: as a customer (`/signup`) or as an organization (`/signup/organization`). Everyone else joins through an invitation.

| Role | Gets it by | Can open |
|---|---|---|
| Customer | Registering | Own tickets, appointments, priority requests, profile |
| Staff | Invitation | Counter |
| Branch manager | Invitation | Dashboard, counter, reports, settings, priority requests and staff list of the branch |
| Organization admin | Invitation by an owner | The whole organization, except managing admins and owners |
| Organization owner | Registering an organization | The whole organization |
| Analyst / auditor | Invitation | Reports, and the activity log when not limited to one branch |
| Super Admin | Database access only | Platform page: organizations, users, health, audit log, configuration |

How access is decided:

- The role chosen on the sign-in page only picks the first page. The real role is read from the database on every request.
- `role_permissions` lists what each role may do. Database rules check it for every read and write, so typing an address or calling the API directly does not get around it.
- An owner can take single permissions away from one person. Nobody can be given more than their role has.
- Managers, staff and analysts can be limited to one branch.
- Invitation links work once, for one email address, for 7 days, and can be revoked. Only a hash of the link is stored.

### Make someone a Super Admin

There is no page for this on purpose. Register the account normally, then run this in the Supabase SQL editor:

```sql
insert into platform_admins (user_id) select id from auth.users where email = 'person@example.com';
```

## Priority lane

Each organization chooses its priority groups and whether they need a document. Picking a group when joining gives no priority by itself. It counts only after an authorized person approves the request online or staff confirm it in person. Documents go to the private `priority-proofs` bucket (JPG, PNG or PDF, up to 4 MB) and open through links that last one minute, only for the customer and reviewers of that organization.

## Assistant

Owners and admins add documents (PDF, Word or text, up to 4 MB each, 50 per organization) under Assistant. Customers can ask questions on the branch page and see public documents only. Staff can ask from the counter and also see team-only documents. The assistant shows the matching parts of the documents and says so when it finds nothing. Questions are not stored.

The team can also ask about the queues themselves, such as "Who is waiting?", "Which service needs help?" or "What were our busiest hours last month?". The assistant can only read, each role gets only what it may see, and every lookup is written to the assistant log.

**Search by meaning** finds "opening times" in a text that only says "schedule". It uses a small open model inside Supabase, which is free. To turn it on, run `supabase functions deploy embed`, choose a long random `EMBED_KEY`, and set it both with `supabase secrets set` and on the website. Then open the Assistant page once, so existing documents are prepared. Without it, the assistant matches words.

To get written answers, run an open model with [Ollama](https://ollama.com) and set `OLLAMA_URL` (for example `http://localhost:11434`) and `OLLAMA_MODEL`. Answers that do not cite a given document are thrown away. Without these settings, or when the model is down, the assistant shows search results. The hosted site cannot reach a model on your own computer.

## Alerts

People can get an alert when they are called, even with the page closed. A ticket holder needs no account: they press "Turn on sound and alert" on the ticket. Signed-in customers can also turn it on under Account and send themselves a test. On iPhones, Ducq must first be added to the home screen. Every message also stays in the app, where the bell shows whether the alert reached the device.

To set it up: run `npx web-push generate-vapid-keys`, set `NEXT_PUBLIC_VAPID_KEY` and `VAPID_PRIVATE_KEY`, and choose a long random `PUSH_KEY`. Store only its fingerprint in the database:

```sql
insert into private.push_key (hash) values (encode(sha256('YOUR PUSH_KEY'::bytea), 'hex'))
  on conflict (one) do update set hash = excluded.hash;
```

## QR codes and appointments

Print a poster for a branch, a service or the whole organization under Branches and services, or download the code as a picture. Replacing a branch code makes old copies stop working. On the Counter screen, staff can scan a ticket with the camera, search by number or name, and check in the day's appointments. The camera needs HTTPS or localhost.

## Planning

Owners, admins, managers and analysts see expected customers per hour, how many counters to consider, a what-if simulator, how accurate past wait estimates were, and unusual days. Forecasts need 21 days and 100 visits of history. They are suggestions and never change a queue. The dashboard warns when a queue needs attention. Customers see usually quieter hours on the branch page. Reports can be exported as CSV or Excel, or saved as a PDF from the print window.

## First steps for new people

- **Alerts.** `/alerts` lists every message about a turn or a booking. Phones open it from the bottom bar.
- **Welcome.** After the first sign-in, people see four short steps that fit their role. They can skip them. It is remembered on the account, so it never returns on another device, and links to a queue, ticket or invitation always open first. It can be watched again from the Account page.
- **Guide.** "Show me around", or Replay guide in the menu, points at the real buttons. Nothing can be changed while it is open, and it uses a practice ticket.
- **Helper.** The help button in the corner answers from fixed texts about Ducq, from a place's public documents on that place's pages, and from live numbers inside a workspace. See `docs/AI.md`.

## Look and pictures

Colors, shapes and motion are defined once in `src/app/globals.css`, with dark values beside the light ones. People choose System, Light or Dark in the menu. The phones on the home page are drawn in code (`src/components/phone.tsx`), so they stay sharp and follow the theme. Puddle, the duck, is a set of pictures in `public/ducks`, so phones never load 3D code. To redraw them, change `scripts/ducks/duck.html` and run `scripts/ducks/render.mjs`. `three` is needed only for that and is not a dependency: install it first with `npm install --no-save three`. After changing the logo, run `npm run dev -- -p 3200` and then `node scripts/brand.mjs`.

## Set up Supabase

1. Back up the database, then run the files in `supabase/migrations` in order. Files 0005 to 0023 replace the old open access rules, so deploy the new site at the same time: the old one stops working with them.
2. If an organization existed before these files, give it an owner:
   ```sql
   insert into organization_memberships (organization_id, user_id, role)
   select o.id, u.id, 'owner' from organizations o, auth.users u where o.name = 'NAME' and u.email = 'person@example.com';
   ```
3. Authentication, URL Configuration: set the site address and add `https://YOUR-SITE/auth/callback**` to the redirect list.
4. Authentication, Email: keep "Confirm email" on and set the minimum password length to 8.
5. Add an SMTP sender. Supabase's built-in email is only for trying things out: it sends 2 messages per hour, and only to members of the Supabase project team.
6. Authentication, Emails: set the SMTP sender name to `Ducq`, then paste these files as the message bodies. Their links also work in another browser or on another device:
   - Confirm signup: `supabase/templates/confirm-signup.html`, subject `Confirm your email for Ducq`
   - Reset password: `supabase/templates/reset-password.html`, subject `Choose a new Ducq password`

## Android app
The folder `android` holds a small app that opens the website full screen with the phone's own browser, so the app is always as new as the website. It needs Android 8 or newer and a browser such as Chrome.

- It opens `/app`, which sends signed-in people to their own dashboard. Everyone else sees the welcome (`/intro`) the first time and the app's start screen (`/hello`) after that. The installed app never shows the website's home page.
- `public/.well-known/assetlinks.json` proves that the website and the app belong together. Without a match, the app still works but shows an address bar.
- Alerts use the website's own alerts and appear under the app's name.

To build it you need JDK 21, Gradle 9.9 and the Android SDK with platform 37, all free. Set `ANDROID_HOME`, and set `QUEUEAI_KEY` to the full path of a private file with these lines:

```
storeFile=C:/path/to/your-key.p12
storePassword=...
keyAlias=queueai
keyPassword=...
```

Then run `gradle assembleRelease` inside `android`. The result is `android/app/build/outputs/apk/release/app-release.apk`. Raise `versionCode` for every new version, copy the file to `public/Ducq.apk`, and update `src/lib/app.ts`. Never put the key or its passwords in the project, and keep a copy somewhere safe: phones only accept an update signed with the same key. If you change the key or the web address, change `assetlinks.json`, `res/values/values.xml` and the address in `AndroidManifest.xml` too.

## Tests

| Command | Checks |
|---|---|
| `npm run typecheck`, `npm run lint` | Types and code rules |
| `npm run test:unit` | Calculations and rules |
| `npm run test:db` | Migrations, access rules, attempts from other organizations and the queue on a real Postgres |
| `npm run test:e2e` | A production build in Microsoft Edge: sign-in, registration, roles, priority, assistant, planning, the full visit from joining to feedback, the welcome, guide and helper for every role, light and dark mode, the home page with and without motion, kiosk, display, appointments, ticket scanning, posters, every settings screen, lost connections, layout at 8 widths and accessibility |

The local stack imitates Supabase sign-in, email and file storage. The file access rules are the real ones, but the Supabase services themselves are not part of these tests.

The browser tests refuse to start when the build points at a hosted database.

## When something goes wrong

| Problem | Try |
|---|---|
| Nothing loads on the live site | Open the project in Supabase. Free projects pause after a week without use and have to be resumed |
| "The local stack is not running" | Keep `npm run stack` open in another window |
| "PostgREST did not start" | Check that ports 54321, 54322 and 54329 are free |
| "This build does not use the local test database" | Run `npm run test:e2e` without `--no-build` |
| Confirmation emails do not arrive | Check spam, then the SMTP settings and the Auth logs in Supabase |
| A confirmation link says it is not valid | Open it in the browser that asked for it, or do step 6 above |
| Appointment times or ticket numbers are off by hours | Set the time zone under Organization |
| No forecast | It needs 21 days and 100 visits |

## Known limits

- Appointment reminders appear when the customer opens the app. They are not emailed or sent earlier as an alert.
- An alert that could not be sent within 10 minutes is dropped, because a late "your turn" would mislead. It stays in the app.
- The app does not send invitation emails. It creates the link to copy or put in an email.
- Until the email templates are changed (step 6), a reset link works only in the browser that asked for it. A confirmation link opened in another browser confirms the address, and the person then signs in.
- Vercel's free plan is for non-commercial use only.
