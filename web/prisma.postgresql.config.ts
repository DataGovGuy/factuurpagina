import "dotenv/config";
import { defineConfig, env } from "prisma/config";

const migrationDatabaseUrl = process.env.DATABASE_URL_UNPOOLED || env("DATABASE_URL");

export default defineConfig({
  schema: "prisma/schema.postgresql.prisma",
  migrations: {
    path: "prisma/migrations/postgresql",
  },
  datasource: {
    url: migrationDatabaseUrl,
  },
});
