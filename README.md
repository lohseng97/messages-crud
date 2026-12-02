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
cp .env.example .env      # then set SESSION_SECRET (openssl rand -base64 32)
npx prisma migrate dev
npx prisma db seed        # demo users: admin@/sam@/val@example.com, password "password123"
npm run dev               # http://localhost:3000
```

The demo accounts are for local use only. Do not seed them in production.

| Account | Role |
|---|---|
| `admin@example.com` | admin |
| `sam@example.com` | member |
| `val@example.com` | viewer (read-only) |

## Features
- **Auth:** signup/login, bcrypt, signed httpOnly session cookie, roles (admin/member/viewer), login rate limit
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
