# TaskBoard

Next.js 16 + Prisma + SQLite (Postgres-ready). Login, projects with a kanban task board and comments, and iMessage-style messaging.

## Demo

![TaskBoard demo: drag a task, send and unsend a message, group chat, and the read-only viewer](docs/demo/demo.gif)

![Kanban board](docs/demo/03-board.jpg)

| | |
|---|---|
| ![Direct message with a photo](docs/demo/07-dm.jpg) | ![Group chat](docs/demo/10-group.jpg) |
| **Direct message** with a photo and unsent-message note | **Group chat** with sender names |
| ![Task with comments](docs/demo/05-task.jpg) | ![Viewer is read-only](docs/demo/13-viewer.jpg) |
| **Task details** and comments | **Viewer role**: same board, read-only |

The full 13-step walkthrough is in [`docs/demo/index.html`](docs/demo/index.html). GitHub shows HTML files as source, so download the file and open it in a browser (the screenshots are embedded). The individual screenshots are in [`docs/demo/`](docs/demo/).

## Run
```bash
npm install
cp .env.example .env
# Generate a secret and paste it into SESSION_SECRET in .env (the app will not start without a strong one):
openssl rand -base64 32
npx prisma migrate dev
npx prisma db seed        # demo users: admin@/sam@/val@example.com, password "password123"
npm run dev               # http://localhost:3000
```

To check the SESSION_SECRET validator on its own: `npm run test:session-secret`.

The demo accounts are for local use only. Do not seed them in production.

| Account | Role |
|---|---|
| `admin@example.com` | admin |
| `sam@example.com` | member |
| `val@example.com` | viewer (read-only) |

**Production / a fresh database:** public signup never creates an admin, and new signups get the `viewer` role. Create the first admin from the command line:

```bash
npm run user:create-admin                                  # prompts for email, name, password
npm run user:create-admin -- --email you@example.com --name "Your Name"
```

Promote or demote anyone with:

```bash
npm run user:set-role -- --email sam@example.com --role member   # admin | member | viewer
npm run user:set-role -- --email sam@example.com --role viewer --force  # only if demoting the last admin
```

`set-role` refuses to demote the only remaining admin unless `--force` is passed.

**Signup settings** (all optional, in `.env`; see `.env.example`):
- `ALLOWED_EMAIL_DOMAIN=example.com` allows signups only from that exact domain (a leading `@` is ignored). This is **not** verified access control: anyone can type an address at that domain until email verification or invites exist.
- `TRUST_PROXY=true` makes the app read the client IP from `X-Forwarded-For` / `X-Real-IP` for the per-IP limit. Set it **only** behind a proxy that overwrites these headers. Otherwise clients can spoof them to bypass the per-IP limit. Without it, there is no per-IP limit, and the per-email and global limits still apply.
- `TRUST_PROXY_HOPS` (default 1) is the number of trusted proxies in front of the app. Proxies such as nginx (`$proxy_add_x_forwarded_for`) and AWS load balancers append the address they received on the **right** of `X-Forwarded-For`, so the client IP is the entry that many positions from the right. The **right-most entries are the trustworthy ones**; anything further left can be sent by the client. If the header has fewer entries than the hop count, the IP is treated as unavailable and no per-IP limit applies.
- Limitation: without a CAPTCHA, an invite code or admin approval, a script can still use up the global signup cap with well-formed junk emails and create junk viewer accounts. This is an accepted limitation of this change.
- `SIGNUP_RATE_PER_IP` (default 5), `SIGNUP_RATE_GLOBAL` (default 100) and `SIGNUP_RATE_WINDOW_MINUTES` (default 60) set the signup limits. Each limit has a fallback for missing or invalid values. Per email, the limit is 3 attempts per window. Limits are in memory, per process.

Run the signup unit tests with `npm run test:signup`.

## Features
- **Auth:** signup/login, bcrypt, signed httpOnly session cookie, roles (admin/member/viewer), login and signup rate limits. Signups default to `viewer`; admins are created with `npm run user:create-admin` and roles changed with `npm run user:set-role`
- **Projects:** create, edit, archive/restore, delete, search, pagination; only owner/admin can modify
- **Tasks:** per-project kanban board (To do / In progress / Done) with drag-and-drop, priority, due date and assignee; creator, project owner or admin can delete
- **Comments:** on each task; authors edit or delete their own, admins can delete any
- **Messaging:** 1:1, group (pick several people), and Everyone (broadcast); text + images (PNG/JPEG/GIF/WebP, 5 MB);
  unsend (sender only; wipes text and deletes the image file); polling every 2.5 s
- Images live in `uploads/` (not public) and are served via an authenticated route
- Viewers are read-only on projects, tasks and comments (they can still send messages); every change is also checked on the server

## Switch to Postgres
Not done yet (TODO). See [Scaling beyond one instance](#scaling-beyond-one-instance) for the steps. Do not delete `prisma/migrations`: migrations already applied to a database must stay in the repo. For Postgres, add a new baseline migration instead.

## Configuration
- `CONVERSATION_LIST_LIMIT` (optional): how many of the most recently active direct and group conversations the sidebar shows, in addition to Everyone. Integer, default `100`, clamped to 10 to 500. There is no pagination yet, so conversations beyond the limit are not shown.

## Tests
- `npm test`: runs every suite below.
- `npm run test:feed`: change-feed logic (overlap window, cursor, merge order, unsend).
- `npm run test:ratelimit`: rate limiter (per-key limits, expired-key sweep, LRU eviction under a flood of keys).
- `npm run test:db`: the message change feed against a throwaway SQLite file (`prisma/test.db`). It is migrated fresh on each run and deleted afterwards.

## Scaling beyond one instance
Not implemented yet; these are TODO. The app runs as one process with SQLite and images on local disk.

- **Postgres (TODO):** set `provider = "postgresql"` in `prisma/schema.prisma` and point `DATABASE_URL` at the database. The SQLite migrations do not replay on Postgres, so create a new baseline migration on an empty Postgres database (`npx prisma migrate dev --name init_postgres`). Do not edit or delete migrations that have already been applied.
- **Object storage for images (TODO):** routes use the `ImageStorage` interface in `lib/storage.ts` (save, delete, open a stream). Add an S3/R2 implementation there and select it in one place.
- **Rate limits (TODO):** `lib/ratelimit.ts` is an in-memory map per process. Move it to Redis or a similar shared store so limits hold across instances.

## Not built yet
Project members, audit log, password reset, task attachments, and automated tests.
