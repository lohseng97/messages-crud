// Create the first admin (or promote an existing account to admin).
// Usage: npm run user:create-admin
//        npm run user:create-admin -- --email you@example.com --name "Your Name"
// Passing --password on the command line works but leaves it in shell history;
// omit it to be prompted (input is hidden).
import { parseArgs } from "node:util";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { loginSchema, signupSchema } from "../lib/validators";
import { ask, closePrompt } from "./cli-prompt";

const db = new PrismaClient();

async function main() {
  const { values } = parseArgs({
    options: {
      email: { type: "string" },
      name: { type: "string" },
      password: { type: "string" },
    },
  });

  const emailInput = values.email ?? (await ask("Email: "));
  const emailParsed = loginSchema.shape.email.safeParse(emailInput);
  if (!emailParsed.success) throw new Error("Invalid email address");
  const email = emailParsed.data;

  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    if (values.name || values.password)
      console.log("Note: --name and --password are ignored for existing accounts.");
    if (existing.role === "admin") {
      console.log(`${email} is already an admin. Nothing changed.`);
      return;
    }
    await db.user.update({ where: { email }, data: { role: "admin" } });
    console.log(`Promoted existing account ${email} to admin (name and password unchanged).`);
    return;
  }

  const name = values.name ?? (await ask("Name: "));
  let password = values.password;
  if (password === undefined) {
    password = await ask("Password (min 8 characters): ", true);
    const repeat = await ask("Repeat password: ", true);
    if (password !== repeat) throw new Error("Passwords do not match");
  }

  const parsed = signupSchema.safeParse({ name, email, password });
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Invalid input:\n${issues}`);
  }

  // Same cost factor as the app's signup action.
  const passwordHash = await bcrypt.hash(parsed.data.password, 12);
  try {
    await db.user.create({
      data: { name: parsed.data.name, email: parsed.data.email, passwordHash, role: "admin" },
    });
  } catch (e) {
    // Another process created the same email between our lookup and insert.
    if ((e as { code?: string }).code === "P2002") throw new Error(`${email} was just created. Re-run to promote it.`);
    throw e;
  }
  console.log(`Created admin ${parsed.data.email}. Sign in at /login.`);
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
