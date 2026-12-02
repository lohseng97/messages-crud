# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Company-wide staff using TaskBoard as a shared internal workspace. They plan work as projects and tasks, discuss it, and message colleagues one-to-one, in groups, or company-wide. Three roles exist: admin, member, and viewer (read-only on projects, tasks and comments; viewers can still send messages).

## Product Purpose
A small team workspace that keeps the work and the conversation about it in one place: projects with a kanban task board and comments, plus direct, group, and company-wide messaging. Current status is a demo/portfolio project, so sample accounts and seeded data are acceptable. Success for now is a complete, convincing demonstration of login, CRUD, and messaging.

## Positioning
Work and chat together: kanban tasks and iMessage-style messaging live in one small app instead of two separate tools.

## Operating Context
- Users sign in with email and password and see every project; owners and admins manage a project, members and admins edit its tasks.
- Task statuses are To do, In progress, and Done, changed by drag-and-drop or a dropdown.
- Messaging has three conversation types: one-to-one, group (two or more people), and an "Everyone" channel that reaches all users. Messages can carry text and images and can be unsent by their sender.
- Runs on Next.js 16 with Prisma and SQLite in development (Postgres-ready). Images are stored on local disk and served only to people in the conversation.

## Capabilities and Constraints
- Projects: create, edit, archive/restore, delete, search, pagination.
- Tasks: priority (low/medium/high), due date, assignee, status; comments on each task.
- Messaging: text plus PNG, JPEG, GIF or WebP images up to 5 MB; unsend erases the text and deletes the image file; new messages arrive by polling every 2.5 seconds, not instantly.
- Permissions are enforced on the server as well as hidden in the interface.
- Not built yet: project members, audit log, password reset, task attachments, automated tests.
- Single-instance assumptions: in-memory login rate limiting and local-disk image storage.

## Brand Commitments
Stated by the owner as binding: message bubbles keep an iMessage look (blue sent, gray received), and the rest of the interface follows Material Design 3 color roles. No product name beyond "TaskBoard", logo, or voice guidelines exist yet.

## Evidence on Hand
- A 13-step screenshot walkthrough at `docs/demo/index.html`, with source images in `docs/demo/`.
- Seeded sample accounts and data (`prisma/seed.ts`), for local use only.
- No real users, testimonials, customer names, benchmarks, or pricing exist; none should be invented.

## Product Principles
- Work and conversation stay in one place; moving between a task and a chat should be quick.
- Roles are real: what a viewer cannot do is blocked on the server, not only hidden.
- Unsend means gone: removed content is actually erased, not merely hidden.
- Everyone can reach everyone: broadcast is a first-class conversation, not an add-on.
