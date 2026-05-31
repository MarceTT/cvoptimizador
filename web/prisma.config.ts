// Load .env.local for local development
import { config } from "dotenv";
import { defineConfig } from "prisma/config";

// Load .env.local (Next.js convention for local environment)
config({ path: ".env.local" });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "npx tsx prisma/seed-admin.ts",
  },
  datasource: {
    url: process.env["DATABASE_URL"],
  },
});
