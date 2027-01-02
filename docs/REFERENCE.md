# Technical reference

For developers who work on Ducq or connect another app to it, such as a future Flutter app. The files in `supabase/migrations` are the source of truth.

## Architecture

- **Next.js 16** (App Router) on Vercel renders the pages. It holds no data and needs no secret key.
- **Supabase** holds the data (Postgres), sign-in (Auth), private files (Storage) and live notifications (Realtime).
- **All rules live in the database.** Permissions, the calling order, capacity and ticket states are enforced by Postgres functions and row level security, so the website, a kiosk and a future mobile app follow the same rules.

| Folder | Contents |
|---|---|
| `src/app/(site)` | Pages with the normal header |
| `src/app/(screen)` | Kiosk, display and poster, without a header |
| `src/app/(welcome)` | Full-screen welcome after sign-in (`/welcome`), the app's first opening (`/intro`) and the app's start screen (`/hello`) |
| `src/app/actions` | Server actions: account, assistant documents, proof uploads |
| `src/components` | Screens and shared controls (`ui.tsx`, `client.tsx`) |
| `src/lib` | Calculations and data access, no layout |
| `supabase/migrations` | Tables, rules and functions, run in order |
| `tests/unit`, `tests/db`, `tests/e2e` | Calculations, database, browser |
| `scripts` | Local stack, demo data, browser test runner, progress |

## Tables

Everything an organization owns carries `organization_id`, and all tables use row level security.

| Table | Holds |
|---|---|
| `profiles` | One row per account: name, contact, status, notification choices, and whether the welcome and guide were finished or skipped |
| `organizations` | Name, industry, time zone, status, retention days, early-notice setting |
| `organization_memberships` | Who works where, role, optional branch limit, withheld permissions |
| `role_permissions` | What each role may do |
| `invitations` | Email, role, branch, expiry. Only a hash of the link is stored |
| `branches`, `business_hours`, `holidays` | Places and when they are open. No hours means always open |
| `services` | Queue settings: prefix, minutes, capacity, priority share, appointment rules |
| `counters`, `counter_services`, `counter_staff` | Desks, what they serve and who may open them. No rows means everything or everyone |
| `tickets` | One visit: state, lane, times, counter, estimate given when joining |
| `ticket_events` | Every state change of a ticket, who did it and why |
| `appointments` | Bookings, with one row per place in a slot |
| `priority_categories`, `customer_priority_requests`, `customer_documents` | Priority groups, requests and proof files |
| `knowledge_documents`, `knowledge_chunks`, `assistant_log` | Assistant documents, their searchable parts, and usage without the questions |
| `notifications`, `favorites`, `feedback` | Customer messages with delivery result, saved places, ratings |
| `push_devices`, `push_messages` | Devices that get alerts and alerts to send. Nobody can read these directly |
| `support_requests` | Questions from organizations to the platform |
| `contact_messages` | Messages from the Contact and Report pages. Only Super Admins read them |
| `private.turn_models` | What each service has learned about its turn times, with its test results. Not readable directly |
| `audit_logs` | Changes to settings, team, access and the platform |
| `platform_admins`, `platform_settings` | Super Admins, sign-up switch, notice |

`private` also holds helper functions, rate-limit counters and unfinished organization registrations. The API cannot reach that schema.

## Roles and permissions

| Permission | Allows | Staff | Manager | Analyst | Admin | Owner |
|---|---|---|---|---|---|---|
| `queue.operate` | Counters, tickets, walk-ins, check-in | Yes | Yes | | Yes | Yes |
| `tickets.view` | Ticket details | Yes | Yes | | Yes | Yes |
| `branch.manage` | Branch, service and counter settings | | Yes | | Yes | Yes |
| `priority.review` | Approve or reject priority requests | | Yes | | Yes | Yes |
| `team.view` | Employee list | | Yes | | Yes | Yes |
| `reports.view` | Reports and planning | | Yes | Yes | Yes | Yes |
| `audit.view` | Activity log | | | Yes | Yes | Yes |
| `team.manage` | Invite, change and remove employees | | | | Yes | Yes |
| `branches.create` | New branches | | | | Yes | Yes |
| `knowledge.manage` | Assistant documents | | | | Yes | Yes |
| `organization.manage` | Organization settings and priority groups | | | | Yes | Yes |
| `admins.manage` | Manage admins and owners | | | | | Yes |

`private.can(organization, permission, branch)` makes the decision. It also checks that the account is active, the branch limit and withheld permissions. Super Admins see counts per organization, not its customers or tickets.

## Ticket states

```mermaid
stateDiagram-v2
  [*] --> waiting: join
  waiting --> called: call_next, or call with a reason
  called --> called: recall
  called --> serving: start
  called --> waiting: skip (goes to the end)
  called --> no_show: no_show
  called --> paused: hold
  serving --> paused: hold
  paused --> waiting: resume (keeps the place)
  serving --> completed: complete
  waiting --> waiting: transfer (keeps the place)
  called --> waiting: transfer
  serving --> waiting: transfer
  paused --> waiting: transfer
  waiting --> cancelled: cancel
  called --> cancelled: cancel
  paused --> cancelled: cancel
```

Any other change is refused with `WRONG_STATE`. Each change locks the counter, the service and then the ticket, so two people can never call the same customer.

**Calling order.** Each service calls up to `priority_ratio` priority tickets in a row, then one regular ticket. Within a lane the longest wait goes first. A counter that serves several services takes the oldest of their next tickets.

**Appointments** go from `booked` to `checked_in` (this creates a ticket), `cancelled` or `no_show`. Check-in opens 30 minutes before the time and closes 15 minutes after it.

## API

Everything the website does is available over HTTPS, so a mobile app can use the same calls with a Supabase client library.

```
POST {SUPABASE_URL}/rest/v1/rpc/{function}
apikey: {ANON_KEY}
Authorization: Bearer {ANON_KEY, or the access token of the signed-in person}
Content-Type: application/json

{"p_code": "..."}
```

A refused call returns status 400 and a fixed code in `message`, for example `QUEUE_FULL`. `src/lib/errors.ts` lists all codes with the sentence to show. Lists hold at most 1,000 rows.

### Without signing in

| Function | Input | Gives |
|---|---|---|
| `public_directory` | `p_query`, `p_industry` | Listed branches, open or not, people waiting |
| `public_organizations` | `p_query` | Organizations to pick from |
| `branch_public`, `service_public` | `p_code` | Page data for a branch or service |
| `join_queue` | `p_code`, `p_name`, `p_category`, `p_note`, `p_source`, `p_idempotency`, `p_client` | `{token, label, existing}` |
| `ticket_public` | `p_token` | Live state, people ahead, estimate |
| `cancel_ticket` | `p_token` | |
| `set_away` | `p_token`, `p_minutes` 5, 10, 20, 30 or empty | Starts an errand, or ends it when empty |
| `more_time` | `p_token` | Lets the next few people go first. Returns how many |
| `send_message` | `p_kind`, `p_topic`, `p_message`, `p_name`, `p_email`, `p_place`, `p_client` | Contact or report message, 5 an hour per device |
| `submit_feedback` | `p_token`, `p_rating` 1 to 5, `p_comment` | |
| `display_board` | `p_code` | Called and waiting numbers, no names |
| `busy_hours` | `p_code` | Average arrivals per weekday and hour |
| `appointment_slots` | `p_code`, `p_day` | Free times and places left |
| `priority_options` | `p_org` or `p_code` | Priority groups |
| `has_public_knowledge`, `search_knowledge` | `p_code`, `p_query`, `p_client`, `p_vector` | Matching parts of public documents |
| `save_push`, `drop_push` | `p_endpoint`, `p_p256dh`, `p_auth`, `p_ticket` | Turn alerts on for one ticket, or off for a device |
| `log_assistant` | `p_method`, `p_model`, `p_sources`, `p_code` | Counts an answer |
| `invitation_preview` | `p_token` | Organization and role of an invitation |

`p_source` is `web` or `qr` for one person's own phone, and `kiosk` for a shared screen. Send the same `p_idempotency` (a UUID) when repeating a request, so a lost reply never creates a second ticket. `p_client` is a random ID kept on the device. The ticket `token` works like a key: anyone who has it can see and cancel the ticket.

### Signed-in customers

`my_tickets`, `my_appointments`, `my_favorites`, `my_priority`, `book_appointment`, `change_appointment` (no new time means cancel), `check_in_appointment`, `set_favorite`, `request_priority`, `attach_document`, `withdraw_priority`, `remind_me`, `save_push`, `test_push`, `accept_invitation`, `delete_my_account`. The tables `profiles` (own row) and `notifications` (own rows) can be read directly.

### Team

| Task | Functions |
|---|---|
| Counter | `open_counter`, `close_counter`, `call_next`, `ticket_action`, `find_ticket`, `set_service_paused` |
| Appointments | `branch_appointments`, `check_in_appointment`, `mark_appointment_missed` |
| Overview | `live_operations`, `org_metrics`, `hourly_arrivals`, `turn_models` |
| Priority | `priority_queue`, `review_priority`, `open_proof` (writes the opening to the activity log) |
| Team | `org_members`, `create_invitation`, `revoke_invitation`, `set_member_role`, `remove_member` |
| Setup | `create_organization`, `pending_registration`, `complete_registration`, `copy_branch`, `rotate_join_code`, `save_document`, `clear_old_customer_details` |

`ticket_action` takes `p_ticket`, `p_action` (`recall`, `start`, `complete`, `no_show`, `skip`, `hold`, `resume`, `cancel`, `transfer`, `call`, `standard`, `priority`, `urgent`), `p_target` (a service for `transfer`, a counter for `call`) and `p_reason` (required for `call` and `urgent`).

Branches, services, counters, hours, holidays and priority groups are read and written as tables. Row level security limits them.

### Platform

`am_platform_admin`, `platform_overview`, `platform_users`, `set_organization_status`, `set_user_status`, `save_platform_settings`, `answer_support`. All of them refuse anyone who is not in `platform_admins`.

### Live updates

New rows in `notifications` arrive through Realtime. Everything else is asked for again on a timer: counter and display every 4 seconds, an active ticket every 5, the dashboard every 10, the kiosk every 15 and branch pages every 20. The timer stops while the page is hidden and slows down after errors. This keeps the free plan's message quota free and recovers by itself after a lost connection.
