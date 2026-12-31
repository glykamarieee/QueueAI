# Handover

For the owner of QueueAI. It covers what exists, what was checked, and what still needs you.

- **Live site:** https://queueai-app.vercel.app
- **Code:** GitHub, branch `main`. Work happens on `feat/queueai-platform`.
- **Database:** Supabase, project region Singapore
- **Progress and open tasks:** [PROJECT_STATUS.md](../PROJECT_STATUS.md)

## What exists

| Area | Working | Not there yet |
|---|---|---|
| Customers | Find a place, join by phone, QR or kiosk, live ticket, appointments, priority requests, ratings, history | |
| Staff | Counters, calling, transfers, walk-ins, scanning, appointments | Automatic choice of the best counter |
| Management | Branches, services, hours, team, roles, reports, exports, planning | |
| Platform | Organizations, users, support, notice, audit log | |
| Notifications | In the app and as a browser pop-up while the page is open | Push messages when the app is closed, email or SMS alerts |
| Assistant | Search in documents with sources | Search by meaning. A real Ollama model still has to be tried |
| Sign-in | Email and password, confirmation, reset, invitations | Second sign-in step |

## What only you can do

1. **Set the time zone of Demo Org** under Organization. It is still UTC, so ticket numbers restart at the wrong hour.
2. **Change the two email templates** (README, "Set up Supabase", step 6). Until then a confirmation link works only in the browser that asked for it.
3. **Open the site at least once a week**, or Supabase pauses the free project.
4. **Export the database now and then.** The free plan makes no backups.
5. **Before any business use**, move from Vercel Hobby to a plan that allows it.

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
