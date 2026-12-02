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

**Production / a fresh database:** public signup never creates an admin, and new signups get the `viewer` role. Create the first admin from the command line:

```bash
npm run user:create-admin                                  # prompts for email, name, password
npm run user:create-admin -- --email you@example.com --name "Your Name"
```

Promote or demote anyone with:

```bash
npm run user:set-role -- --email sam@example.com --role member   # admin | member | viewer
```

Optional: set `ALLOWED_EMAIL_DOMAIN=example.com` in `.env` to allow signups only from that exact email domain. Signup is rate-limited per client IP and globally.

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
Change `provider` in `prisma/schema.prisma` to `postgresql`, set `DATABASE_URL`, delete `prisma/migrations`, run `npx prisma migrate dev`.

## Not built yet
Project members, audit log, password reset, task attachments, and automated tests.
