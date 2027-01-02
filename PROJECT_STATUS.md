# Ducq feature tracker

<!-- progress:start -->
**Overall progress: 99%** (271 of 272 tasks done: 271 DONE, 1 TESTING)
<!-- progress:end -->

**Current phase:** finished, waiting for the owner's checks
**Current task:** Try the alerts on a real phone (17.3). The owner's list is in docs/HANDOVER.md

Section numbers match the master prompt, so 9.3 is an item from its section 9. Section 31 is the instruction to start, so it has no items. Section 32 lists extras, section 33 is the sign-in specification, section 34 is the first redesign and the Android app, section 35 is the new look, and section 36 is the full redesign that starts in Figma.

Statuses: NOT STARTED, IN PROGRESS, PENDING (waiting on another task or the owner), ON HOLD, TESTING, BLOCKED, NEEDS REVISION, DONE (built and verified).
`npm run progress` recalculates the percentage, which is DONE items divided by all items.

## Build order
| Phase | Work | Sections |
|---|---|---|
| 1 | Foundation and test stack | 1, 2, 3, 6 |
| 2 | Database, tenancy, roles, security | 7, 22, 23 |
| 3 | Queue engine | 12 |
| 4 | Design system and app shell | 20, 24 |
| 5 | Customer experience | 4, 5, 8 |
| 6 | Staff and administration | 10, 11 |
| 7 | QR, kiosk, display, live updates | 9, 19 |
| 8 | Appointments and notifications | 16, 17 |
| 9 | Analytics, prediction, advanced features | 13, 14, 18, 32 |
| 10 | Assistant and knowledge base | 15 |
| 11 | Responsive, accessibility, full testing | 21, 25 |
| 12 | Documentation, deployment, handover | 26, 27, 28, 29, 30 |

## 1. Master directive
| Item | Status | Notes |
|---|---|---|
| 1.1 Inspect the repository, database, branches and build | DONE | Build passed, lint had 6 errors, kiosk and display were mockups |
| 1.2 Full roadmap covering every section of the master prompt | DONE | This file |
| 1.3 General-purpose product, no hard-coded industry, school or country | DONE | All 13 industry templates create a working queue, database tests |

## 2. Project facts and constraints
| Item | Status | Notes |
|---|---|---|
| 2.1 Zero-cost stack: free tiers and open source only | DONE | Supabase free, Vercel Hobby, Gmail sender and open-source packages. Limits in docs/DECISIONS.md |
| 2.2 Verify free-tier limits for Supabase and Vercel | DONE | Built-in Supabase email: 2 per hour and only to project team members. Real use needs a free SMTP sender |
| 2.3 Usage limits and safe fallbacks when a service is down or rate-limited | DONE | Table of limits and what happens in docs/DECISIONS.md. Lost connection, rate limit and missing model tested |
| 2.4 No secrets in code, logs, commits or docs | DONE | Whole Git history, tracked files and app code searched on Dec 31, 2026. Nothing found |
| 2.5 Remove the test password published in README.md | DONE | Removed. Change that password on the live site too |
| 2.6 Git identity glykamarieee, no unneeded co-author lines | DONE | All commits by glykamarieee, no co-author lines |

## 3. Working method
| Item | Status | Notes |
|---|---|---|
| 3.1 Market and competitor research | DONE | Qminder, Waitwhile and QLess compared from their public pages only |
| 3.2 Queue operations and optimization research | DONE | Staffing and wait-estimate studies, summarized in docs/DECISIONS.md and docs/AI.md |
| 3.3 AI and forecasting approach review | DONE | Methods, data and tests in docs/AI.md |
| 3.4 UX and interaction review | DONE | Waiting research applied to the ticket page. Every page checked at 8 widths |
| 3.5 Architecture and database review | DONE | docs/REFERENCE.md. Supabase performance check run and its findings fixed |
| 3.6 Security and privacy review | DONE | docs/DECISIONS.md. Supabase security check, access list and secret search |
| 3.7 Testing and reliability review | DONE | Test layers and failure tests described in the README |

## 4. Industry coverage
| Item | Status | Notes |
|---|---|---|
| 4.1 Organizations with multiple branches | DONE | Browser and database tests pass |
| 4.2 Service categories, counters and staff teams | DONE | Browser and database tests pass |
| 4.3 Operating hours, holidays and service rules | DONE | Browser and database tests pass |
| 4.4 Editable templates: school, hospital, clinic, laboratory, government, bank | DONE | Every template tested on a real database |
| 4.5 Editable templates: retail, restaurant, support center, office, transport, event, other | DONE | Every template tested on a real database |

## 5. Product ecosystem
| Item | Status | Notes |
|---|---|---|
| 5.1 Responsive web app | DONE | Every main page checked at 320, 375, 390, 430, 768, 1024, 1366 and 1920 |
| 5.2 Installable PWA with an offline page | DONE | Install files, offline page and recovery tested in the browser |
| 5.3 Reusable API layer documented for a future Flutter app | DONE | API with inputs, codes and live updates in docs/REFERENCE.md. Not yet tried from a Flutter app |
| 5.4 Separate experiences: customer, staff, organization admin, platform admin, kiosk, display | DONE | Database and browser tests pass |

## 6. Technology and architecture
| Item | Status | Notes |
|---|---|---|
| 6.1 Next.js, TypeScript, Tailwind and Supabase structure with clear layers | DONE | Structure in docs/REFERENCE.md, build passes |
| 6.2 Reviewable SQL migrations that keep existing data | DONE | 18 migrations, applied to a clean Postgres in every test run |
| 6.3 Typed data access and input validation | DONE | Strict types without exceptions, input checked in the site and again in the database |
| 6.4 Error boundaries and secure server actions | DONE | Error pages at every level, every server action checks input and role |
| 6.5 Local test stack: real Postgres and API server, no Docker | DONE | Database and browser tests pass |
| 6.6 Vitest and Playwright set up | DONE | Database and browser tests pass |

## 7. Authentication, tenancy and roles
| Item | Status | Notes |
|---|---|---|
| 7.1 Close live security holes: anyone can edit tickets, users can edit their own role | DONE | Live on 2026-12-31. Visitors get "not allowed" when reading tickets or profiles |
| 7.2 Sign up, sign in, sign out, email confirmation | DONE | Database and browser tests pass. Real email delivery needs an SMTP sender on Supabase |
| 7.3 Password reset and change | DONE | Database and browser tests pass. Real email delivery needs an SMTP sender on Supabase |
| 7.4 Roles: owner, admin, branch manager, staff, analyst, customer, platform superadmin | DONE | Database and browser tests pass |
| 7.5 Permissions enforced in the database and on the server | DONE | Database and browser tests pass |
| 7.6 Tenant and branch isolation with RLS | DONE | Database and browser tests pass |
| 7.7 Invitations: create, accept, expire, revoke | DONE | Database and browser tests pass |
| 7.8 Change role, remove member, protect the last owner | DONE | Database and browser tests pass |
| 7.9 Tenant isolation tests with several organizations and roles | DONE | Database and browser tests pass |

## 8. Customer experience
| Item | Status | Notes |
|---|---|---|
| 8.1 Find an organization or branch | DONE | Tested in the browser on desktop and phone |
| 8.2 Browse services with wait estimates, hours and open status | DONE | Tested in the browser on desktop and phone |
| 8.3 Join a queue and get a digital ticket | DONE | Tested in the browser on desktop and phone |
| 8.4 Live position, status and what to do next | DONE | Tested in the browser on desktop and phone |
| 8.5 All states: waiting, called, serving, paused, completed, cancelled, no-show | DONE | Each state shown to the customer in browser tests |
| 8.6 Cancel a ticket | DONE | Tested in the browser on desktop and phone |
| 8.7 Ticket history | DONE | Tested in the browser on desktop and phone |
| 8.8 Feedback after service | DONE | Tested in the browser on desktop and phone |
| 8.9 Saved places | DONE | Tested in the browser on desktop and phone |
| 8.10 Join without an account or smartphone (guest, kiosk, staff-assisted) | DONE | Guest, kiosk and staff walk-in tested in the browser |

## 9. QR codes
| Item | Status | Notes |
|---|---|---|
| 9.1 QR for organization, branch, service, joining and customer ticket | DONE | Posters for a branch, a service or the whole organization. Tickets have their own code |
| 9.2 Download and print QR posters | DONE | Print the poster or download the code as a picture |
| 9.3 Replace a QR code so old copies stop working | DONE | Tested in the browser: the old code stops working |
| 9.4 Ticket code expiry | DONE | Ticket links stop working after 30 days |
| 9.5 Staff camera scanning and manual lookup | DONE | Scan with the camera, or search by number or name. Browser test with a simulated camera, and confirmed by the owner on a real phone |
| 9.6 Protection from forged, guessed, replayed and duplicate use | DONE | Database tests pass |
| 9.7 Rate limits on joining and lookup | DONE | Database tests pass |

## 10. Staff operations
| Item | Status | Notes |
|---|---|---|
| 10.1 Open and close a counter, see assigned queues | DONE | Database and browser tests pass |
| 10.2 Call next eligible customer | DONE | Database and browser tests pass |
| 10.3 Recall, skip, no-show | DONE | Tested in the browser on desktop and phone |
| 10.4 Start and complete service | DONE | Database and browser tests pass |
| 10.5 Hold and resume a ticket | DONE | Tested in the browser on desktop and phone |
| 10.6 Transfer to another service | DONE | Tested in the browser on desktop and phone |
| 10.7 Pause and resume a service | DONE | Tested in the browser on desktop and phone |
| 10.8 Add a walk-in for a customer | DONE | Database and browser tests pass |
| 10.9 Customer notes needed for service | DONE | Tested in the browser on desktop and phone |
| 10.10 Two staff can never take the same ticket | DONE | Database tests pass |
| 10.11 Confirmation on consequential actions | DONE | Tested in the browser on desktop and phone |
| 10.12 Ticket history and audit trail | DONE | Database tests pass |

## 11. Administration
| Item | Status | Notes |
|---|---|---|
| 11.1 Organization profile and public information | DONE | Tested in the browser on desktop and phone |
| 11.2 Branches | DONE | Tested in the browser on desktop and phone |
| 11.3 Services and queue rules | DONE | Tested in the browser on desktop and phone |
| 11.4 Counters | DONE | Tested in the browser on desktop and phone |
| 11.5 Staff and memberships | DONE | Database and browser tests pass |
| 11.6 Weekly schedules and holidays | DONE | Tested in the browser on desktop and phone |
| 11.7 Priority policy | DONE | Database and browser tests pass |
| 11.8 Display settings and announcements | DONE | Announcement on branch page and display, tested in the browser |
| 11.9 Notification settings | DONE | Customers choose theirs. The organization sets how early "Almost your turn" is sent |
| 11.10 Platform overview: organizations, usage, system health | DONE | Browser tests pass |
| 11.11 Platform abuse signals and suspension, audited, no access to tenant tickets | DONE | Database and browser tests pass |
| 11.12 Support requests workflow | DONE | Tested in the browser on desktop and phone |

## 12. Queue engine
| Item | Status | Notes |
|---|---|---|
| 12.1 FIFO queues per service and branch | DONE | Database tests pass |
| 12.2 Published priority rule that cannot starve regular customers | DONE | Database tests pass |
| 12.3 Appointments and walk-ins in one queue | DONE | Database tests pass |
| 12.4 Capacity limits | DONE | Database tests pass |
| 12.5 Transfers that keep the customer's place | DONE | Database tests pass |
| 12.6 Simultaneous joins and duplicate submissions | DONE | Database tests pass |
| 12.7 Idempotent retries after network failure | DONE | Database tests pass |
| 12.8 Stale screens, service pauses and staff handoff | DONE | Lost connection, recovery, pause and reopening a counter tested |
| 12.9 Server-side position and wait estimates | DONE | Database tests pass |
| 12.10 Concurrency tests against real Postgres | DONE | Database tests pass |

## 13. AI, machine learning and prediction
| Item | Status | Notes |
|---|---|---|
| 13.1 Wait-time prediction from service history with a range | DONE | Database tests for both sources, accuracy shown on Planning |
| 13.2 Service-duration estimates per service | DONE | From the last 100 visits, or the setting until there are 8. Tested |
| 13.3 Demand forecast by hour | DONE | Planning screen: hourly forecast for today and 6 days ahead |
| 13.4 Time-based validation against a simple baseline | DONE | Tested on the last 14 days against copying last week; the better one is used and both errors are shown |
| 13.5 Congestion detection | DONE | Dashboard warns when a queue is in trouble or waits will pass 30 minutes |
| 13.6 Staffing recommendation, decision left to people | DONE | Counters to consider per hour for a chosen wait goal. Nothing changes by itself |
| 13.7 Anomaly detection | DONE | Unusual days on the Planning screen |
| 13.8 Accuracy, data quality and drift tracking with model versions | DONE | Estimate error, range hit rate, comparison and 7-day drift on Planning |
| 13.9 Clear fallback and explanation when data is too thin | DONE | Planning says what is missing until there are 21 days and 100 visits |

## 14. Advanced features
| Item | Status | Notes |
|---|---|---|
| 14.1 Queue digital twin built from live and recent data | DONE | Simulator starts from live counters, arrivals, visit length and people waiting |
| 14.2 What-if simulator: counters, demand, service speed | DONE | What if? on Planning, tested in the browser |
| 14.3 Queue health score with visible formula | DONE | Health score on the dashboard with the formula explained |
| 14.4 Bottleneck discovery | DONE | Dashboard names the queue and the cause |
| 14.5 Proactive congestion alerts | DONE | Needs attention notice, refreshed every 10 seconds |
| 14.6 Fairness monitoring | DONE | Fairness between lanes in Reports |
| 14.7 Customer visit planner: quieter times to come | DONE | Plan your visit on the branch page: pick a day, see quieter hours |
| 14.8 Intelligent routing to a suitable service or counter | DONE | Tested on desktop and phone sizes, live |
| 14.9 Feedback sentiment and topics | DONE | Comment topics and latest comments in Reports |
| 14.10 Improvement suggestions based on measured data | DONE | Suggestions in Reports from measured data |
| 14.11 Experimental features labeled | DONE | Simulator has an Experimental label |

## 15. Assistant, knowledge base and agents
| Item | Status | Notes |
|---|---|---|
| 15.1 Upload PDF, DOCX and TXT with safe validation | DONE | File type is checked from its contents, 4 MB limit |
| 15.2 Text extraction and chunking | DONE | Read with free libraries, tested with real PDF, Word and text files |
| 15.3 Search with source citations | DONE | Matching passages with their document title |
| 15.4 Embeddings with pgvector | DONE | Live: related 0.827, unrelated 0.720. Word search is the fallback |
| 15.5 Delete and re-index documents | DONE | Delete and replace on the Assistant page |
| 15.6 Customer assistant | DONE | On the branch page, public documents only |
| 15.7 Organization knowledge assistant | DONE | On the Assistant page and the counter |
| 15.8 Local open model through Ollama, optional | DONE | Tried with gpt-oss:20b: 6 of 6 questions handled correctly |
| 15.9 Honest fallback to search results when no model is available | DONE | Shows search results, or says nothing was found |
| 15.10 Agents with limited read-only tools, structured output and audit log | DONE | Database and browser tests pass, live |
| 15.11 Prompt-injection and cross-tenant tests | DONE | Fake instructions, invented sources and other organizations are covered |
| 15.12 Assistant rate limits | DONE | 15 questions a minute per person, 120 per organization |

## 16. Appointments
| Item | Status | Notes |
|---|---|---|
| 16.1 Bookable services, slot length and capacity | DONE | Owner form for slot length and places added and tested |
| 16.2 Lead time, booking window and cancellation rules | DONE | Owner form for all three rules added and tested |
| 16.3 Book, reschedule, cancel | DONE | Tested in the browser on desktop and phone, also at a branch with no opening hours |
| 16.4 No double booking, enforced by a database constraint | DONE | 12 people booking 3 places at once: exactly 3 succeed |
| 16.5 Check-in into the live queue | DONE | Tested in the browser on desktop and phone |
| 16.6 Reminders | DONE | In-app, once within 24 hours, when the customer opens the app. Database tests pass |
| 16.7 Staff appointment list | DONE | On the Counter screen: check in, missed, cancel |

## 17. Notifications
| Item | Status | Notes |
|---|---|---|
| 17.1 In-app notifications | DONE | List, unread count and mark as read tested in the browser |
| 17.2 Browser notifications while the app is open | DONE | Pop-up when called, tested in the browser. The missing worker file is now there |
| 17.3 PWA push notifications | TESTING | Live and tested with a stand-in alert service. Still to try on a real phone |
| 17.4 Email through a verified free provider | DONE | Owner confirmed the message arrived |
| 17.5 Preferences | DONE | Turn, almost my turn, and appointments. Database and browser tests pass |
| 17.6 Delivery status and in-app fallback | DONE | Database and browser tests pass, live |

## 18. Analytics and exports
| Item | Status | Notes |
|---|---|---|
| 18.1 Volume, throughput, abandonment, no-shows | DONE | Checked in the browser |
| 18.2 Average, median and 90th percentile wait | DONE | Checked in the browser |
| 18.3 Service duration and staff workload | DONE | Workload per staff member in Reports |
| 18.4 Peak demand by hour and weekday | DONE | Busiest hours and weekdays in Reports |
| 18.5 Branch and service comparison | DONE | Checked in the browser |
| 18.6 Customer feedback report | DONE | Ratings, topics and comments |
| 18.7 Metric definitions, date range and data freshness | DONE | Definitions, date range and update time shown in Reports |
| 18.8 Filter, sort and paginate | DONE | Reports filter by date and branch and sort. The activity log has pages |
| 18.9 CSV export with permission checks | DONE | Another organization cannot download it |
| 18.10 PDF and Excel export | DONE | Excel file opened in Excel. PDF through Print or save as PDF |

## 19. Kiosk and display
| Item | Status | Notes |
|---|---|---|
| 19.1 Kiosk: choose a service, join, get a ticket and QR | DONE | Tested in the browser |
| 19.2 Kiosk ticket printing through the browser | DONE | Prints black on white without the buttons |
| 19.3 Kiosk resets itself for the next person | DONE | Clears itself after 30 seconds |
| 19.4 Display: called tickets, counters, announcements | DONE | Tested in the browser |
| 19.5 Voice announcements and high contrast | DONE | Voice tested in the browser. Dark screen with large text passes the contrast check |
| 19.6 No personal information on public screens | DONE | Customer names never reach the screen |

## 20. Design system
| Item | Status | Notes |
|---|---|---|
| 20.1 Tokens: color, type, spacing, radius, elevation, motion, focus | DONE | All 126 browser tests pass in both themes, live |
| 20.2 Buttons, inputs, forms, tables, cards, tabs | DONE | All 126 browser tests pass in both themes, live |
| 20.3 Dialogs, menus, tooltips, badges, alerts, toasts | DONE | All 126 browser tests pass in both themes, live |
| 20.4 Charts | DONE | All 126 browser tests pass in both themes, live |
| 20.5 Empty, loading and error states | DONE | All 126 browser tests pass in both themes, live |
| 20.6 Navigation that adapts to each role and screen | DONE | Database and browser tests pass |
| 20.7 Landing page | DONE | All 126 browser tests pass in both themes, live |
| 20.8 Purposeful motion with reduced-motion support | DONE | All 126 browser tests pass in both themes, live |
| 20.9 No dead links, fake buttons or placeholder controls | DONE | A browser test opens every link an owner can reach |

## 21. Responsive and accessible
| Item | Status | Notes |
|---|---|---|
| 21.1 Phone widths: 320, 375, 390, 430 | DONE | Every main page checked at 320, 375, 390, 430, 768, 1024, 1366 and 1920 |
| 21.2 Tablet and desktop widths: 768, 1024, 1366, 1920 | DONE | Every main page checked at 320, 375, 390, 430, 768, 1024, 1366 and 1920 |
| 21.3 Keyboard navigation and visible focus | DONE | Skip link, menu, dialogs and focus tested by keyboard |
| 21.4 Screen-reader names, headings and live announcements | DONE | One main heading, no skipped levels, a title and named controls on every page, tested. Not tried with a real screen reader |
| 21.5 Automated accessibility scan on every main page | DONE | Automatic scan on every main page |
| 21.6 Color contrast at WCAG AA | DONE | Automatic scan on every main page |

## 22. Database and data governance
| Item | Status | Notes |
|---|---|---|
| 22.1 Normalized schema with keys, indexes and constraints | DONE | Every link indexed and every table protected, checked by a test |
| 22.2 Audit events for admin and queue actions | DONE | Settings, team, access and platform in the audit log, tickets in their history. Tested |
| 22.3 Retention setting and clearing of old customer details | DONE | Owner button added and tested |
| 22.4 Delete my account | DONE | Tested in the browser: sign-in gone, tickets unlinked |
| 22.5 Safe labeled seed data | DONE | npm run seed, labelled as sample data, local database only |

## 23. Security and privacy
| Item | Status | Notes |
|---|---|---|
| 23.1 Rate limiting and abuse prevention | DONE | Limits on joining, booking, inviting, asking and priority requests. Bursts tested |
| 23.2 Security headers and content security policy | DONE | Sent on every page. The policy blocks other sites. Inline scripts stay allowed because pages are partly prebuilt |
| 23.3 File upload checks | DONE | Database and browser tests pass |
| 23.4 Tests: cross-tenant, role escalation, IDOR, injection | DONE | Every team function called with real IDs from outside: nothing returned or changed |
| 23.5 Tests: QR abuse, replay, unauthorized export | DONE | Replaced codes, bursts, repeated requests and report downloads tested |
| 23.6 Dependency review | DONE | npm audit found no known vulnerabilities on Dec 31, 2026 |
| 23.7 Known risks documented | DONE | docs/DECISIONS.md |

## 24. Real functionality
| Item | Status | Notes |
|---|---|---|
| 24.1 Every control works or is removed | DONE | Every button and form used in a browser test. The last ten were added on Dec 31, 2026 |
| 24.2 Loading, success, error and empty states on every workflow | DONE | Failures tested at joining, tickets and the counter |
| 24.3 Success shown only after the server confirms | DONE | Database and browser tests pass |

## 25. Testing
| Item | Status | Notes |
|---|---|---|
| 25.1 Lint, format and type checks | DONE | Lint, types and 22 unit tests pass |
| 25.2 Unit tests | DONE | Lint, types and 22 unit tests pass |
| 25.3 Database and RLS tests | DONE | Database and browser tests pass |
| 25.4 End-to-end: customer journey | DONE | Join, get called, get served and leave feedback, on desktop and phone |
| 25.5 End-to-end: staff journey | DONE | Open counter, call, recall, start and complete, on desktop and phone |
| 25.6 End-to-end: admin and platform journeys | DONE | Setup, profile, support, roles and platform tested in the browser |
| 25.7 Failure tests: network, stale session, invalid input, no AI | DONE | Lost connection, lost reply, ended session, bad addresses and no AI model tested |
| 25.8 Console errors, broken links and server log check | DONE | Every reachable page opened with no browser errors. No server errors on Vercel |

## 26. Repository workflow
| Item | Status | Notes |
|---|---|---|
| 26.1 Feature branch with clear commits | DONE | feat/queueai-platform, merged into main |
| 26.2 Push to GitHub | DONE | Branch and main pushed |

## 27. Deployment
| Item | Status | Notes |
|---|---|---|
| 27.1 Migrations ready for Supabase | DONE | Files 0001 to 0015, steps in the README |
| 27.2 Apply migrations to the live Supabase project | DONE | Files 0005 to 0009 applied to the live database, existing data kept |
| 27.3 Vercel environment and production build | DONE | Production build on Vercel, running in Singapore next to the database |
| 27.4 Deploy and verify the live site | DONE | https://queueai-app.vercel.app, 13 pages checked on desktop and phone sizes |

## 28. Documentation
| Item | Status | Notes |
|---|---|---|
| 28.1 README: setup, environment names, tests, deployment, troubleshooting | DONE | Architecture, setup, sample data, tests, deployment and troubleshooting |
| 28.2 Feature status matrix | DONE | In docs/HANDOVER.md, details in this file |
| 28.3 Database, roles, ticket states and API reference | DONE | docs/REFERENCE.md |
| 28.4 AI methods, data sources and evaluation | DONE | docs/AI.md |
| 28.5 Free-tier limits, security decisions, known limitations | DONE | docs/DECISIONS.md |
| 28.6 Handover | DONE | docs/HANDOVER.md |

## 29. Definition of done
| Item | Status | Notes |
|---|---|---|
| 29.1 All 11 release checks confirmed | DONE | Checked for release fbb8d14: 197 unit and database tests, 93 browser tests, no secrets, no runtime errors. Repeated after the redesign |

## 30. Final report
| Item | Status | Notes |
|---|---|---|
| 30.1 Final report delivered | DONE | Delivered on January 2, 2027 |

## 32. Extras beyond the prompt
| Item | Status | Notes |
|---|---|---|
| 32.1 Predicted versus actual wait shown to admins | DONE | On the Planning screen |
| 32.2 Shareable live ticket link for family or companions | DONE | Tested: follows live, shows no name |
| 32.3 Chime and page-title alert when called | DONE | Tested in the browser |
| 32.4 Service busy-hours chart on public pages | DONE | Part of Plan your visit |
| 32.5 Step-by-step setup checklist for new organizations | DONE | Database and browser tests pass |
| 32.6 Copy a branch setup to a new branch | DONE | Tested in the browser on desktop and phone |

## 33. Sign-in, registration and role access
The 18 acceptance tests from the owner's specification are 33.9 to 33.26.
| Item | Status | Notes |
|---|---|---|
| 33.1 Login page with role guidance, password toggle and clear errors | DONE | Database and browser tests pass |
| 33.2 Customer registration | DONE | Database and browser tests pass |
| 33.3 Organization registration that survives interruption | DONE | Database and browser tests pass |
| 33.4 Employee Management and invitations | DONE | Database and browser tests pass |
| 33.5 Role permissions table and per-person limits | DONE | Database and browser tests pass |
| 33.6 Role dashboards and workspace selection | DONE | Database and browser tests pass |
| 33.7 Priority groups, requests, private proof files and review | DONE | Database and browser tests pass |
| 33.8 Super Admin platform page | DONE | Database and browser tests pass |
| 33.9 Customer can register and sign in | DONE | Database and browser tests pass |
| 33.10 Customer cannot open staff or admin dashboards | DONE | Database and browser tests pass |
| 33.11 Owner can register and create an organization | DONE | Database and browser tests pass |
| 33.12 Owner can invite employees | DONE | Database and browser tests pass |
| 33.13 Invited staff can accept and sign in | DONE | Database and browser tests pass |
| 33.14 Staff cannot reach another branch | DONE | Database and browser tests pass |
| 33.15 Branch manager cannot reach other branches | DONE | Database and browser tests pass |
| 33.16 Admin cannot reach another organization | DONE | Database and browser tests pass |
| 33.17 Analyst cannot operate queues | DONE | Database and browser tests pass |
| 33.18 Super Admin cannot be created publicly | DONE | Database and browser tests pass |
| 33.19 Password reset works | DONE | Database and browser tests pass |
| 33.20 Email verification works | DONE | Database and browser tests pass |
| 33.21 Expired and revoked invitations are refused | DONE | Database and browser tests pass |
| 33.22 Priority requests stay pending until reviewed | DONE | Database and browser tests pass |
| 33.23 Proof documents are closed to unauthorized users | DONE | Database and browser tests pass |
| 33.24 Several memberships are handled | DONE | Database and browser tests pass |
| 33.25 Typed addresses do not bypass permissions | DONE | Database and browser tests pass |
| 33.26 Works on mobile and desktop | DONE | Database and browser tests pass |

## 34. Redesign, first steps and Android app
| Item | Status | Notes |
|---|---|---|
| 34.1 Light and dark mode on every page | DONE | All browser and database tests pass, live |
| 34.2 Scroll-driven 3D home page | DONE | All browser and database tests pass, live |
| 34.3 Welcome shown once, for each role | DONE | All browser and database tests pass, live |
| 34.4 Interactive guide for each role, with replay | DONE | All browser and database tests pass, live |
| 34.5 3D robot helper with chat | DONE | All browser and database tests pass, live |
| 34.6 App icons and share picture | DONE | All browser and database tests pass, live |
| 34.7 Redesign live | DONE | Live since January 2, 2027. Public pages checked on the live site, no errors |
| 34.8 Android app (APK) | DONE | Signed. Opening, full screen, QR links, dark mode and icon tried on a virtual Android 16 phone |

## 35. New look: premium and clean, with the app in front
Asked for on January 2, 2027. The first redesign had too much 3D and felt like a cartoon.
| Item | Status | Notes |
|---|---|---|
| 35.1 Home page that presents the app, with phone mockups of real screens | DONE | All 130 browser tests pass, live |
| 35.2 Download button, QR code on computers, and APK served from the site | DONE | All 130 browser tests pass, live |
| 35.3 Offer the app after someone has a ticket | DONE | All 130 browser tests pass, live |
| 35.4 Remove toy-like 3D, clouds and the robot everywhere, keep the help chat | DONE | Robot and clouds are gone. Puddle the duck answers in the help chat |
| 35.5 Welcome screens in the new look | DONE | Live, as the sliding street in 36.7 |
| 35.6 Full testing and release of the new look | DONE | Live. Same test run and release as 36.10 |

## 36. Full redesign, designed in Figma first
Figma file: https://www.figma.com/design/1wicthBp91j5P7gGwg2hwv/Queue

| Task | Status | Notes |
|---|---|---|
| 36.1 Figma colors for light and dark, type, spacing, shadows and motion notes | DONE | Checked in Figma |
| 36.2 Figma components: buttons, fields, curved tab bar, header, footer, chat, ticket, phone | DONE | Checked in Figma |
| 36.3 Figma samples: home page, live ticket and onboarding | DONE | The owner asked to build it after choosing the name |
| 36.4 Remaining Figma screens: website pages, customer, staff, admin, display, kiosk, poster, onboarding for every role | DONE | Made and checked in Figma |
| 36.5 Build the website: home, FAQ, footer, About, Help, Contact, Report, Terms, Privacy | DONE | Live. Terms and Privacy are marked as drafts until the owner approves them |
| 36.6 Build the customer app screens and curved tab bar | DONE | Live, with a new Alerts page for phones |
| 36.7 Build the onboarding with the sliding street, and restyle the guide | DONE | Live. The street stands still with reduced motion |
| 36.8 Build the staff, admin, display, kiosk and poster screens | DONE | Live: side menu, blue ticket panel at the counter, waiting-room screen, kiosk and poster |
| 36.9 Restyle the help chat | DONE | Puddle answers in the new look. Browser tests pass |
| 36.10 Full testing and release of the redesign | DONE | Live. 229 unit and database tests and 153 browser tests pass |
| 36.11 Errand mode: choose 5, 10, 20 or 30 minutes away, "Head back" alert, on/off and extra minutes per organization | DONE | Live. "Head back" is sent in the app and to the device |
| 36.12 "I need more time": let a few people go first and keep the ticket, shown to staff | DONE | Live. Three people by default, twice per ticket, set per organization |
| 36.13 Turn-time prediction: a clock time and a range, updated as the line moves | DONE | Live. Learns from each service's own visits once it has 100. No paid AI |
| 36.14 Measure how often the prediction was right, and show it in Reports | DONE | Live. Shown in Reports and Planning, next to the plain formula |
| 36.15 Early alerts for tickets taken without an account | DONE | Already built in migration 0016. Browser test passes |
| 36.16 Write each opening of a priority document to the activity log | DONE | Live. Each opening by staff is in the activity log |
| 36.17 Duck mascot, handwritten logo, app icon and pond colors in Figma | DONE | Page 9. The new colors are on every page and were checked |
| 36.18 Choose the new name | DONE | Ducq, chosen by the owner. A trademark check is still advised |
| 36.19 Put the new name, logo and duck in the site, emails and Android app | DONE | Live. Site, emails and Android app 1.1.0 use the new name |
| 36.20 Installed app opens its own welcome, start screen and guide, not the website | DONE | Live. First opening, later openings and the guide are tested |
| 36.21 Three choices at sign-in: Customer, Staff, Admin | DONE | Live. Access levels in the database are unchanged |
| 36.22 Email links explain themselves: confirmed in another browser, already used, or password link | DONE | Live. Tested from a mail page, in another browser and a second time |
