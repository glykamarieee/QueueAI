# QueueAI feature tracker

<!-- progress:start -->
**Overall progress: 1%** (2 of 210 tasks done: 2 DONE, 200 NOT STARTED, 5 IN PROGRESS, 3 PENDING)
<!-- progress:end -->

**Current phase:** Phase 1, foundation
**Current task:** 6.5 Local test stack, then 7.1 closing the live security holes

Section numbers match the master prompt, so 9.3 is an item from its section 9. Section 31 is the instruction to start, so it has no items. Section 32 lists extras.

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
| 1.3 General-purpose product, no hard-coded industry, school or country | NOT STARTED |  |

## 2. Project facts and constraints
| Item | Status | Notes |
|---|---|---|
| 2.1 Zero-cost stack: free tiers and open source only | NOT STARTED |  |
| 2.2 Verify free-tier limits for Supabase and Vercel | IN PROGRESS | Main limits checked, email sending limit still to confirm |
| 2.3 Usage limits and safe fallbacks when a service is down or rate-limited | NOT STARTED |  |
| 2.4 No secrets in code, logs, commits or docs | NOT STARTED |  |
| 2.5 Remove the test password published in README.md | NOT STARTED |  |
| 2.6 Git identity glykamarieee, no unneeded co-author lines | NOT STARTED |  |

## 3. Working method
| Item | Status | Notes |
|---|---|---|
| 3.1 Market and competitor research | IN PROGRESS | First pass on Qminder, Waitwhile and QLess |
| 3.2 Queue operations and optimization research | NOT STARTED |  |
| 3.3 AI and forecasting approach review | NOT STARTED |  |
| 3.4 UX and interaction review | NOT STARTED |  |
| 3.5 Architecture and database review | NOT STARTED |  |
| 3.6 Security and privacy review | NOT STARTED |  |
| 3.7 Testing and reliability review | NOT STARTED |  |

## 4. Industry coverage
| Item | Status | Notes |
|---|---|---|
| 4.1 Organizations with multiple branches | NOT STARTED |  |
| 4.2 Service categories, counters and staff teams | NOT STARTED |  |
| 4.3 Operating hours, holidays and service rules | NOT STARTED |  |
| 4.4 Editable templates: school, hospital, clinic, laboratory, government, bank | NOT STARTED |  |
| 4.5 Editable templates: retail, restaurant, support center, office, transport, event, other | NOT STARTED |  |

## 5. Product ecosystem
| Item | Status | Notes |
|---|---|---|
| 5.1 Responsive web app | NOT STARTED |  |
| 5.2 Installable PWA with an offline page | NOT STARTED |  |
| 5.3 Reusable API layer documented for a future Flutter app | NOT STARTED |  |
| 5.4 Separate experiences: customer, staff, organization admin, platform admin, kiosk, display | NOT STARTED |  |

## 6. Technology and architecture
| Item | Status | Notes |
|---|---|---|
| 6.1 Next.js, TypeScript, Tailwind and Supabase structure with clear layers | NOT STARTED |  |
| 6.2 Reviewable SQL migrations that keep existing data | NOT STARTED |  |
| 6.3 Typed data access and input validation | NOT STARTED |  |
| 6.4 Error boundaries and secure server actions | NOT STARTED |  |
| 6.5 Local test stack: real Postgres and API server, no Docker | IN PROGRESS | Binaries downloaded |
| 6.6 Vitest and Playwright set up | IN PROGRESS | Packages installed, not configured |

## 7. Authentication, tenancy and roles
| Item | Status | Notes |
|---|---|---|
| 7.1 Close live security holes: anyone can edit tickets, users can edit their own role | NOT STARTED |  |
| 7.2 Sign up, sign in, sign out, email confirmation | NOT STARTED |  |
| 7.3 Password reset and change | NOT STARTED |  |
| 7.4 Roles: owner, admin, branch manager, staff, analyst, customer, platform superadmin | NOT STARTED |  |
| 7.5 Permissions enforced in the database and on the server | NOT STARTED |  |
| 7.6 Tenant and branch isolation with RLS | NOT STARTED |  |
| 7.7 Invitations: create, accept, expire, revoke | NOT STARTED |  |
| 7.8 Change role, remove member, protect the last owner | NOT STARTED |  |
| 7.9 Tenant isolation tests with several organizations and roles | NOT STARTED |  |

## 8. Customer experience
| Item | Status | Notes |
|---|---|---|
| 8.1 Find an organization or branch | NOT STARTED |  |
| 8.2 Browse services with wait estimates, hours and open status | NOT STARTED |  |
| 8.3 Join a queue and get a digital ticket | NOT STARTED |  |
| 8.4 Live position, status and what to do next | NOT STARTED |  |
| 8.5 All states: waiting, called, serving, paused, completed, cancelled, no-show | NOT STARTED |  |
| 8.6 Cancel a ticket | NOT STARTED |  |
| 8.7 Ticket history | NOT STARTED |  |
| 8.8 Feedback after service | NOT STARTED |  |
| 8.9 Saved places | NOT STARTED |  |
| 8.10 Join without an account or smartphone (guest, kiosk, staff-assisted) | NOT STARTED |  |

## 9. QR codes
| Item | Status | Notes |
|---|---|---|
| 9.1 QR for organization, branch, service, joining and customer ticket | NOT STARTED |  |
| 9.2 Download and print QR posters | NOT STARTED |  |
| 9.3 Replace a QR code so old copies stop working | NOT STARTED |  |
| 9.4 Ticket code expiry | NOT STARTED |  |
| 9.5 Staff camera scanning and manual lookup | NOT STARTED |  |
| 9.6 Protection from forged, guessed, replayed and duplicate use | NOT STARTED |  |
| 9.7 Rate limits on joining and lookup | NOT STARTED |  |

## 10. Staff operations
| Item | Status | Notes |
|---|---|---|
| 10.1 Open and close a counter, see assigned queues | NOT STARTED |  |
| 10.2 Call next eligible customer | NOT STARTED |  |
| 10.3 Recall, skip, no-show | NOT STARTED |  |
| 10.4 Start and complete service | NOT STARTED |  |
| 10.5 Hold and resume a ticket | NOT STARTED |  |
| 10.6 Transfer to another service | NOT STARTED |  |
| 10.7 Pause and resume a service | NOT STARTED |  |
| 10.8 Add a walk-in for a customer | NOT STARTED |  |
| 10.9 Customer notes needed for service | NOT STARTED |  |
| 10.10 Two staff can never take the same ticket | NOT STARTED |  |
| 10.11 Confirmation on consequential actions | NOT STARTED |  |
| 10.12 Ticket history and audit trail | NOT STARTED |  |

## 11. Administration
| Item | Status | Notes |
|---|---|---|
| 11.1 Organization profile and public information | NOT STARTED |  |
| 11.2 Branches | NOT STARTED |  |
| 11.3 Services and queue rules | NOT STARTED |  |
| 11.4 Counters | NOT STARTED |  |
| 11.5 Staff and memberships | NOT STARTED |  |
| 11.6 Weekly schedules and holidays | NOT STARTED |  |
| 11.7 Priority policy | NOT STARTED |  |
| 11.8 Display settings and announcements | NOT STARTED |  |
| 11.9 Notification settings | NOT STARTED |  |
| 11.10 Platform overview: organizations, usage, system health | NOT STARTED |  |
| 11.11 Platform abuse signals and suspension, audited, no access to tenant tickets | NOT STARTED |  |
| 11.12 Support requests workflow | NOT STARTED |  |

## 12. Queue engine
| Item | Status | Notes |
|---|---|---|
| 12.1 FIFO queues per service and branch | NOT STARTED |  |
| 12.2 Published priority rule that cannot starve regular customers | NOT STARTED |  |
| 12.3 Appointments and walk-ins in one queue | NOT STARTED |  |
| 12.4 Capacity limits | NOT STARTED |  |
| 12.5 Transfers that keep the customer's place | NOT STARTED |  |
| 12.6 Simultaneous joins and duplicate submissions | NOT STARTED |  |
| 12.7 Idempotent retries after network failure | NOT STARTED |  |
| 12.8 Stale screens, service pauses and staff handoff | NOT STARTED |  |
| 12.9 Server-side position and wait estimates | NOT STARTED |  |
| 12.10 Concurrency tests against real Postgres | NOT STARTED |  |

## 13. AI, machine learning and prediction
| Item | Status | Notes |
|---|---|---|
| 13.1 Wait-time prediction from service history with a range | NOT STARTED |  |
| 13.2 Service-duration estimates per service | NOT STARTED |  |
| 13.3 Demand forecast by hour | NOT STARTED |  |
| 13.4 Time-based validation against a simple baseline | NOT STARTED |  |
| 13.5 Congestion detection | NOT STARTED |  |
| 13.6 Staffing recommendation, decision left to people | NOT STARTED |  |
| 13.7 Anomaly detection | NOT STARTED |  |
| 13.8 Accuracy, data quality and drift tracking with model versions | NOT STARTED |  |
| 13.9 Clear fallback and explanation when data is too thin | NOT STARTED |  |

## 14. Advanced features
| Item | Status | Notes |
|---|---|---|
| 14.1 Queue digital twin built from live and recent data | NOT STARTED |  |
| 14.2 What-if simulator: counters, demand, service speed | NOT STARTED |  |
| 14.3 Queue health score with visible formula | NOT STARTED |  |
| 14.4 Bottleneck discovery | NOT STARTED |  |
| 14.5 Proactive congestion alerts | NOT STARTED |  |
| 14.6 Fairness monitoring | NOT STARTED |  |
| 14.7 Customer visit planner: quieter times to come | NOT STARTED |  |
| 14.8 Intelligent routing to a suitable service or counter | NOT STARTED |  |
| 14.9 Feedback sentiment and topics | NOT STARTED |  |
| 14.10 Improvement suggestions based on measured data | NOT STARTED |  |
| 14.11 Experimental features labeled | NOT STARTED |  |

## 15. Assistant, knowledge base and agents
| Item | Status | Notes |
|---|---|---|
| 15.1 Upload PDF, DOCX and TXT with safe validation | NOT STARTED |  |
| 15.2 Text extraction and chunking | NOT STARTED |  |
| 15.3 Search with source citations | NOT STARTED |  |
| 15.4 Embeddings with pgvector | NOT STARTED | Needs a free embedding model, full-text search is the fallback |
| 15.5 Delete and re-index documents | NOT STARTED |  |
| 15.6 Customer assistant | NOT STARTED |  |
| 15.7 Organization knowledge assistant | NOT STARTED |  |
| 15.8 Local open model through Ollama, optional | NOT STARTED | gpt-oss:20b is already installed on this computer |
| 15.9 Honest fallback to search results when no model is available | NOT STARTED |  |
| 15.10 Agents with limited read-only tools, structured output and audit log | NOT STARTED |  |
| 15.11 Prompt-injection and cross-tenant tests | NOT STARTED |  |
| 15.12 Assistant rate limits | NOT STARTED |  |

## 16. Appointments
| Item | Status | Notes |
|---|---|---|
| 16.1 Bookable services, slot length and capacity | NOT STARTED |  |
| 16.2 Lead time, booking window and cancellation rules | NOT STARTED |  |
| 16.3 Book, reschedule, cancel | NOT STARTED |  |
| 16.4 No double booking, enforced by a database constraint | NOT STARTED |  |
| 16.5 Check-in into the live queue | NOT STARTED |  |
| 16.6 Reminders | NOT STARTED |  |
| 16.7 Staff appointment list | NOT STARTED |  |

## 17. Notifications
| Item | Status | Notes |
|---|---|---|
| 17.1 In-app notifications | NOT STARTED |  |
| 17.2 Browser notifications while the app is open | NOT STARTED |  |
| 17.3 PWA push notifications | NOT STARTED |  |
| 17.4 Email through a verified free provider | NOT STARTED |  |
| 17.5 Preferences | NOT STARTED |  |
| 17.6 Delivery status and in-app fallback | NOT STARTED |  |

## 18. Analytics and exports
| Item | Status | Notes |
|---|---|---|
| 18.1 Volume, throughput, abandonment, no-shows | NOT STARTED |  |
| 18.2 Average, median and 90th percentile wait | NOT STARTED |  |
| 18.3 Service duration and staff workload | NOT STARTED |  |
| 18.4 Peak demand by hour and weekday | NOT STARTED |  |
| 18.5 Branch and service comparison | NOT STARTED |  |
| 18.6 Customer feedback report | NOT STARTED |  |
| 18.7 Metric definitions, date range and data freshness | NOT STARTED |  |
| 18.8 Filter, sort and paginate | NOT STARTED |  |
| 18.9 CSV export with permission checks | NOT STARTED |  |
| 18.10 PDF and Excel export | NOT STARTED |  |

## 19. Kiosk and display
| Item | Status | Notes |
|---|---|---|
| 19.1 Kiosk: choose a service, join, get a ticket and QR | NOT STARTED |  |
| 19.2 Kiosk ticket printing through the browser | NOT STARTED |  |
| 19.3 Kiosk resets itself for the next person | NOT STARTED |  |
| 19.4 Display: called tickets, counters, announcements | NOT STARTED |  |
| 19.5 Voice announcements and high contrast | NOT STARTED |  |
| 19.6 No personal information on public screens | NOT STARTED |  |

## 20. Design system
| Item | Status | Notes |
|---|---|---|
| 20.1 Tokens: color, type, spacing, radius, elevation, motion, focus | NOT STARTED |  |
| 20.2 Buttons, inputs, forms, tables, cards, tabs | NOT STARTED |  |
| 20.3 Dialogs, menus, tooltips, badges, alerts, toasts | NOT STARTED |  |
| 20.4 Charts | NOT STARTED |  |
| 20.5 Empty, loading and error states | NOT STARTED |  |
| 20.6 Navigation that adapts to each role and screen | NOT STARTED |  |
| 20.7 Landing page | NOT STARTED |  |
| 20.8 Purposeful motion with reduced-motion support | NOT STARTED |  |
| 20.9 No dead links, fake buttons or placeholder controls | NOT STARTED |  |

## 21. Responsive and accessible
| Item | Status | Notes |
|---|---|---|
| 21.1 Phone widths: 320, 375, 390, 430 | NOT STARTED |  |
| 21.2 Tablet and desktop widths: 768, 1024, 1366, 1920 | NOT STARTED |  |
| 21.3 Keyboard navigation and visible focus | NOT STARTED |  |
| 21.4 Screen-reader names, headings and live announcements | NOT STARTED |  |
| 21.5 Automated accessibility scan on every main page | NOT STARTED |  |
| 21.6 Color contrast at WCAG AA | NOT STARTED |  |

## 22. Database and data governance
| Item | Status | Notes |
|---|---|---|
| 22.1 Normalized schema with keys, indexes and constraints | NOT STARTED |  |
| 22.2 Audit events for admin and queue actions | NOT STARTED |  |
| 22.3 Retention setting and clearing of old customer details | NOT STARTED |  |
| 22.4 Delete my account | NOT STARTED |  |
| 22.5 Safe labeled seed data | NOT STARTED |  |

## 23. Security and privacy
| Item | Status | Notes |
|---|---|---|
| 23.1 Rate limiting and abuse prevention | NOT STARTED |  |
| 23.2 Security headers and content security policy | NOT STARTED |  |
| 23.3 File upload checks | NOT STARTED |  |
| 23.4 Tests: cross-tenant, role escalation, IDOR, injection | NOT STARTED |  |
| 23.5 Tests: QR abuse, replay, unauthorized export | NOT STARTED |  |
| 23.6 Dependency review | NOT STARTED |  |
| 23.7 Known risks documented | NOT STARTED |  |

## 24. Real functionality
| Item | Status | Notes |
|---|---|---|
| 24.1 Every control works or is removed | NOT STARTED |  |
| 24.2 Loading, success, error and empty states on every workflow | NOT STARTED |  |
| 24.3 Success shown only after the server confirms | NOT STARTED |  |

## 25. Testing
| Item | Status | Notes |
|---|---|---|
| 25.1 Lint, format and type checks | NOT STARTED |  |
| 25.2 Unit tests | NOT STARTED |  |
| 25.3 Database and RLS tests | NOT STARTED |  |
| 25.4 End-to-end: customer journey | NOT STARTED |  |
| 25.5 End-to-end: staff journey | NOT STARTED |  |
| 25.6 End-to-end: admin and platform journeys | NOT STARTED |  |
| 25.7 Failure tests: network, stale session, invalid input, no AI | NOT STARTED |  |
| 25.8 Console errors, broken links and server log check | NOT STARTED |  |

## 26. Repository workflow
| Item | Status | Notes |
|---|---|---|
| 26.1 Feature branch with clear commits | IN PROGRESS | On feat/queueai-platform, nothing committed yet |
| 26.2 Push to GitHub | PENDING | Needs the owner's go-ahead |

## 27. Deployment
| Item | Status | Notes |
|---|---|---|
| 27.1 Migrations ready for Supabase | NOT STARTED |  |
| 27.2 Apply migrations to the live Supabase project | PENDING | Needs the owner: the connected account does not include this project |
| 27.3 Vercel environment and production build | NOT STARTED |  |
| 27.4 Deploy and verify the live site | PENDING | After migrations and push |

## 28. Documentation
| Item | Status | Notes |
|---|---|---|
| 28.1 README: setup, environment names, tests, deployment, troubleshooting | NOT STARTED |  |
| 28.2 Feature status matrix | NOT STARTED |  |
| 28.3 Database, roles, ticket states and API reference | NOT STARTED |  |
| 28.4 AI methods, data sources and evaluation | NOT STARTED |  |
| 28.5 Free-tier limits, security decisions, known limitations | NOT STARTED |  |
| 28.6 Handover | NOT STARTED |  |

## 29. Definition of done
| Item | Status | Notes |
|---|---|---|
| 29.1 All 11 release checks confirmed | NOT STARTED |  |

## 30. Final report
| Item | Status | Notes |
|---|---|---|
| 30.1 Final report delivered | NOT STARTED |  |

## 32. Extras beyond the prompt
| Item | Status | Notes |
|---|---|---|
| 32.1 Predicted versus actual wait shown to admins | NOT STARTED |  |
| 32.2 Shareable live ticket link for family or companions | NOT STARTED |  |
| 32.3 Chime and page-title alert when called | NOT STARTED |  |
| 32.4 Service busy-hours chart on public pages | NOT STARTED |  |
| 32.5 Step-by-step setup checklist for new organizations | NOT STARTED |  |
| 32.6 Copy a branch setup to a new branch | NOT STARTED |  |
