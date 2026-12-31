# Decisions, limits and risks

For whoever maintains or runs QueueAI. Prices and limits were checked on December 31, 2026 and can change.

## Free plans

QueueAI costs nothing to run on these plans, and no payment method is needed.

| Service | Free limit that matters | What happens at the limit | Source |
|---|---|---|---|
| Supabase | 500 MB database, 1 GB files, 5 GB traffic a month, 50,000 active users a month, 2 projects | Requests can be refused | [Pricing](https://supabase.com/pricing) |
| Supabase | Projects pause after a week without activity | The site cannot load data until someone resumes the project in Supabase | [Pricing](https://supabase.com/pricing) |
| Supabase | No automatic backups | Make your own copy before large changes | [Pricing](https://supabase.com/pricing) |
| Vercel Hobby | Personal, non-commercial use only | A business needs a paid plan or another host | [Hobby plan](https://vercel.com/docs/plans/hobby) |
| Vercel Hobby | 1 million function calls, 4 hours of processor time, 100 GB traffic a month | The site can be paused | [Hobby plan](https://vercel.com/docs/plans/hobby) |
| Gmail as sender | Daily sending limit set by Google | Confirmation emails stop for the day | |

The live database was 14 MB at the time of the check. Assuming 1 to 2 KB for a ticket and its history, which is an estimate and not a measurement, 500 MB is enough for a few hundred thousand visits.

**Traffic is the first limit to watch.** An open counter or display asks for news every 4 seconds, which is about 7,000 requests in 8 hours. Close displays that nobody looks at.

### When something is down

| Problem | What people see |
|---|---|
| Connection lost | The last numbers stay on screen with a notice. It tries again by itself, more slowly after each error |
| Too many requests | A message to wait a minute |
| A reply got lost while joining | Trying again returns the same ticket |
| Realtime unavailable | Notifications are still checked every 30 seconds |
| No model, or the model is down | The assistant shows search results |
| Too little history | Estimates use the typical minutes, and forecasts say what is missing |
| Sign-in expired | A message to sign in again |

## Main decisions

| Decision | Why |
|---|---|
| Rules in the database, not in the website | One place to get right. A direct API call meets the same limits |
| Asking on a timer instead of live channels for queues | Works through lost connections and stays inside the free message quota |
| Locks and unique indexes for joining and calling | 40 people joining and 12 staff calling at the same moment were tested without a double number or a double call |
| Priority share instead of priority first | Regular customers always move. The rule is shown to everyone |
| Priority only after review | Choosing a group on a form proves nothing |
| A ticket opens with a secret link | Customers need no account |
| Simple forecasts with a visible test | Small places have little history. A simple method that shows its error is more honest than a complex one that cannot be checked |
| Text search first, model optional | Free, fast, private, and always shows its source |
| No service-role key in the app | A leak of the website's settings gives nobody extra access |

## What the research changed

- **Products:** Qminder, Waitwhile and QLess all offer remote joining, live position and staff screens. QueueAI adds a published priority rule and its own accuracy figures. Only their public pages were compared.
- **People waiting:** waits feel longer when they are uncertain, unexplained or unfair ([overview of Maister's work](https://uen.pressbooks.pub/servicesmgt/chapter/chapter-12-the-psychology-of-waiting/)). So tickets show the number of people ahead, a range instead of one exact time, the reason for a pause, and the priority rule. This is mostly expert observation, not controlled studies.
- **Staffing:** the usual formula (Erlang C) assumes nobody leaves, and can suggest too many counters ([Erlang C](https://www.techtarget.com/news/Erlang-C/851446/)). QueueAI simulates instead, because it can start with the people already waiting. It shares the same weakness.
- **Forecasts and estimates:** see [AI.md](AI.md).

## Security

| Topic | What is done |
|---|---|
| Access | Row level security on every table. Functions check the role each time. Signed-out visitors can call 16 public functions and read one table with the platform notice |
| Other organizations | A test calls every team and platform function with another organization's real IDs as a customer, a rival owner and a visitor. Nothing is returned or changed |
| Roles | They come from the database, never from the form. Sign-up data cannot create a role |
| Invitations | One use, one email address, 7 days, revocable, stored as a hash |
| Files | Type checked by content, 4 MB, private storage, links that last one minute |
| Browser | Content security policy, no framing by other sites, camera only for scanning |
| Abuse | Limits for joining, booking, inviting, asking and priority requests |
| Records | Settings, team, access and platform changes go to the audit log. Ticket changes go to the ticket history |
| Personal data | Owners set how long names are kept and can clear older ones. Customers can delete their account |

The last review (December 31, 2026) found no keys or passwords in the code or its Git history, no known vulnerabilities in the packages used, and no open access in Supabase's own security check.

## Known risks

| Risk | Effect | What would fix it |
|---|---|---|
| Leaked-password check is off | People can choose a password known from other leaks | It needs a paid Supabase plan |
| Inline scripts are allowed | The content security policy gives less protection if a script is ever injected. React escapes all text. The only raw markup inserted is the QR code the app draws itself | Render every page on request, which is slower |
| The device ID can be changed by an attacker | Someone can take several tickets. The service limit of 60 joins a minute still holds | Staff can cancel them. Requiring an account would stop it |
| Ticket links work without signing in | Anyone who gets the link can see and cancel that ticket. It shows no name | Do not post ticket links |
| No second sign-in step | A stolen password is enough to get in | Supabase supports authenticator apps. The screens are not built |
| One person can hold the only Super Admin account | Losing it means using the database to add another | Add a second one |
| Free plan without backups | A mistake in the database cannot be undone | Export regularly |
