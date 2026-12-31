# QueueAI

Universal, AI-powered queue management and customer-flow platform.

## Stack
- Next.js (App Router) + TypeScript + Tailwind CSS
- Supabase (PostgreSQL, Auth, RLS, Realtime)
- Vercel deployment

## Setup
1. Copy `.env.local.example` to `.env.local` and fill Supabase URL + anon key.
2. Run migrations in `supabase/migrations` via Supabase SQL editor or CLI.
3. `npm install && npm run dev`

## Test credentials
- Email: test@queueai.com
- Password: Test1234!

## Feature status
| Feature | Status |
|---|---|
| Auth (signup/login) | Implemented |
| Customer queue join | Implemented |
| Staff dashboard | Implemented |
| Admin service mgmt | Implemented |
| Kiosk / Display | Implemented |
| QR codes | Planned |
| Analytics | Planned |
| AI features | Planned |
| Appointments | Planned |
| RLS tenant isolation | Partial |

## Deployment
https://queue-lglw37hl8-glyka-maries-projects.vercel.app
