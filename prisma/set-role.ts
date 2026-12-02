// Change an existing user's role.
// Usage: npm run user:set-role -- --email someone@example.com --role member
// Refuses to demote the last admin unless --force is passed.
import { parseArgs } from "node:util";
import { PrismaClient } from "@prisma/client";
import { loginSchema, roleSchema, ROLES } from "../lib/validators";
import { ask, closePrompt } from "./cli-prompt";

const db = new PrismaClient();

async function main() {
  const { values } = parseArgs({
    options: {
      email: { type: "string" },
      role: { type: "string" },
      force: { type: "boolean" },
    },
  });

  const emailInput = values.email ?? (await ask("Email: "));
  const emailParsed = loginSchema.shape.email.safeParse(emailInput);
  if (!emailParsed.success) throw new Error("Invalid email address");
  const email = emailParsed.data;

  const roleInput = values.role ?? (await ask(`Role (${ROLES.join("|")}): `));
  const roleParsed = roleSchema.safeParse(roleInput.trim());
  if (!roleParsed.success) throw new Error(`Role must be one of: ${ROLES.join(", ")}`);
  const role = roleParsed.data;

  const user = await db.user.findUnique({ where: { email } });
  if (!user) throw new Error(`No user with email ${email}`);
  if (user.role === role) {
    console.log(`${email} is already ${role}. Nothing changed.`);
    return;
  }
  if (user.role === "admin" && role !== "admin" && !values.force) {
    const admins = await db.user.count({ where: { role: "admin" } });
    if (admins <= 1)
      throw new Error(`${email} is the only admin. Refusing to demote it. Pass --force to override.`);
  }
  await db.user.update({ where: { email }, data: { role } });
  console.log(`Updated ${email}: ${user.role} -> ${role}`);
}

main()
  .catch((e: unknown) => {
    console.error(`Error: ${e instanceof Error ? e.message : String(e)}`);
    process.exitCode = 1;
  })
  .finally(() => {
    closePrompt();
    return db.$disconnect();
  });
