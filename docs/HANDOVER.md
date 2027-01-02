# Handover

For the owner of Ducq. It covers what exists, what was checked, and what still needs you.

- **Live site:** https://ducq.vercel.app. The old address, https://queueai-app.vercel.app, keeps working, so printed QR codes and older links still open
- **Code:** GitHub, branch `main`. Work happens on `feat/queueai-platform`.
- **Database:** Supabase, project region Singapore
- **Progress and open tasks:** [PROJECT_STATUS.md](../PROJECT_STATUS.md)

## What exists

| Area | Working | Not there yet |
|---|---|---|
| Customers | Find a place, join by phone, QR or kiosk, live ticket, appointments, priority requests, ratings, history | |
| Staff | Counters, calling, transfers, walk-ins, scanning, appointments, suggested counter | |
| Management | Branches, services, hours, team, roles, reports, exports, planning | |
| Platform | Organizations, users, support, notice, audit log | |
| Notifications | In the app and as an alert on the device, also when the app is closed | Email or SMS alerts |
| Assistant | Search by words and meaning with sources, questions about live queues, written answers with Ollama | |
| Sign-in | Email and password, confirmation, reset, invitations | Second sign-in step |

## What only you can do

1. **Check the time zone of each new organization** under Organization. Ticket numbers restart at midnight there.
2. **Change the two email templates** (README, "Set up Supabase", step 6). Until then a reset link works only in the browser that asked for it, and the emails still say QueueAI.
3. **Open the site at least once a week**, or Supabase pauses the free project.
4. **Export the database now and then.** The free plan makes no backups.
5. **Before any business use**, move from Vercel Hobby to a plan that allows it.

6. **Keep both addresses in Supabase** under Authentication, URL Configuration, Redirect URLs: `https://ducq.vercel.app/**` and `https://queueai-app.vercel.app/**`. Email links fail on an address that is not listed.
7. **Check the name Ducq for trademarks** before any business use.
8. **Super Admin.** Chosen and set on January 2, 2027. Sign in with the Admin choice to read messages from Contact and Report.
9. **Read the Terms and Privacy pages.** They are drafts until you approve them.

## Everyday tasks

| Task | How |
|---|---|
| Try changes safely | `npm run stack`, then `npm run seed` for sample data. Both use only your computer |
| Check changes | `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:e2e` |
| Publish | Run new files in `supabase/migrations` first, then deploy and promote on Vercel |
| Go back | Promote the previous deployment on Vercel. Migrations only add things, so the older site keeps working with them, back to file 0005 |
| Suspend someone | Platform page, Users or Organizations |

## Reading further

- [REFERENCE.md](REFERENCE.md): database, roles, ticket states, API
- [AI.md](AI.md): predictions and assistant
- [DECISIONS.md](DECISIONS.md): free plans, choices, security, risks
