import { z } from "zod";

export const signupSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(60),
  email: z.string().trim().toLowerCase().email("Invalid email").max(120),
  password: z.string().min(8, "At least 8 characters").max(100),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(100),
});

export const projectSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
  description: z.string().trim().max(2000).default(""),
});

export const messageSchema = z.object({
  conversationId: z.string().min(1),
  body: z.string().trim().max(4000),
});

export const newConversationSchema = z.object({
  kind: z.enum(["DIRECT", "GROUP"]),
  name: z.string().trim().max(60).optional(),
  userIds: z.array(z.string().min(1)).min(1).max(100),
});

export const ROLES = ["admin", "member", "viewer"] as const;
export const roleSchema = z.enum(ROLES);

export const STATUSES = ["todo", "doing", "done"] as const;
export const PRIORITIES = ["low", "medium", "high"] as const;

export const taskSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(140),
  body: z.string().trim().max(5000).default(""),
  priority: z.enum(PRIORITIES).default("medium"),
  status: z.enum(STATUSES).optional(),
  // "" → null; otherwise yyyy-mm-dd stored as UTC midnight so it never shifts by timezone
  dueDate: z
    .string()
    .optional()
    .transform((v) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00Z`) : null)),
  assigneeId: z.string().optional().transform((v) => v || null),
});

export const commentSchema = z.object({ body: z.string().trim().min(1, "Write something").max(2000) });
