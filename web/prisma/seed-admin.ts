/**
 * Idempotent seed script for initial admin user.
 * 
 * Usage: npx prisma db seed
 * 
 * Creates admin with email mtoro6@gmail.com if not exists.
 * Logs generated password to console on first run.
 */

import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import * as bcrypt from "bcryptjs";
import * as crypto from "crypto";
import { config } from "dotenv";

// Load .env.local for DATABASE_URL
config({ path: ".env.local" });

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const ADMIN_EMAIL = "mtoro6@gmail.com";

/**
 * Generate a cryptographically secure password.
 * Format: 16 chars alphanumeric for easy typing.
 */
function generateSecurePassword(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = crypto.randomBytes(16);
  return Array.from(bytes)
    .map((byte) => chars[byte % chars.length])
    .join("");
}

async function main() {
  console.log("Checking for existing admin user...");

  const existingAdmin = await prisma.adminUser.findUnique({
    where: { email: ADMIN_EMAIL },
  });

  if (existingAdmin) {
    console.log(`Admin already exists: ${ADMIN_EMAIL}`);
    console.log("Skipping creation (idempotent).");
    return;
  }

  const password = generateSecurePassword();
  const passwordHash = await bcrypt.hash(password, 12);

  await prisma.adminUser.create({
    data: {
      email: ADMIN_EMAIL,
      password_hash: passwordHash,
    },
  });

  console.log("\n========================================");
  console.log("  ADMIN USER CREATED");
  console.log("========================================");
  console.log(`  Email:    ${ADMIN_EMAIL}`);
  console.log(`  Password: ${password}`);
  console.log("========================================");
  console.log("\n  SAVE THIS PASSWORD - it cannot be recovered!\n");
}

main()
  .catch((e) => {
    console.error("Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
