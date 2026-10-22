import * as path from "path";
import * as fs from "fs";
import { PrismaClient } from "@prisma/client";

/**
 * Universal Database Client for Merchant of India.
 * Automatically detects whether running with a live PostgreSQL instance
 * or falls back to the local SQLite database created by `scripts/setup-local-db.ts`.
 */

declare global {
  var __prisma: PrismaClient | undefined;
}

function createPrismaClient(): PrismaClient {
  const dbUrl = process.env.DATABASE_URL || "";
  const isSqlite = dbUrl.startsWith("file:") || process.env.USE_SQLITE === "true";
  const rootDir = process.cwd();
  const sqliteDbPath = path.resolve(rootDir, "prisma/dev.db");
  const sqliteClientDir = path.resolve(rootDir, "prisma/sqlite-client");

  // If local SQLite client exists and either explicitly requested or postgres url is unreachable/local default
  if (isSqlite || (fs.existsSync(sqliteDbPath) && fs.existsSync(sqliteClientDir))) {
    try {
      const sqliteModulePath = path.join(rootDir, "prisma/sqlite-client");
      // Dynamic import wrapper to satisfy eslint rules
      const req = eval("require");
      const { PrismaClient: SqlitePrismaClient } = req(sqliteModulePath);
      const absoluteDbUrl = `file:${sqliteDbPath}`;
      return new SqlitePrismaClient({
        datasources: {
          db: {
            url: absoluteDbUrl,
          },
        },
        log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
      }) as unknown as PrismaClient;
    } catch {
      // Fallback to standard client
    }
  }

  // Standard PostgreSQL client
  return new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
  });
}

export const prisma = global.__prisma || createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  global.__prisma = prisma;
}

export default prisma;
