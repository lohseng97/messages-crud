# TaskBoard

Next.js 16 + Prisma + SQLite (Postgres-ready). Login, project CRUD, and iMessage-style messaging.

## Run
```bash
npm install
cp .env.example .env      # then set SESSION_SECRET (openssl rand -base64 32)
npx prisma migrate dev
npx prisma db seed        # demo users: admin@/sam@/val@example.com, password "password123"
npm run dev
```

## Features
- **Auth:** signup/login, bcrypt, signed httpOnly session cookie, roles (admin/member/viewer), login rate limit
- **Projects:** create, edit, archive/restore, delete, search, pagination; only owner/admin can modify
- **Messaging:** 1:1, group (pick several people), and Everyone (broadcast); text + images (PNG/JPEG/GIF/WebP, 5 MB);
  unsend (sender only; wipes text and deletes the image file); polling every 2.5 s
- Images live in `uploads/` (not public) and are served via an authenticated route

## Switch to Postgres
Change `provider` in `prisma/schema.prisma` to `postgresql`, set `DATABASE_URL`, delete `prisma/migrations`, run `npx prisma migrate dev`.
