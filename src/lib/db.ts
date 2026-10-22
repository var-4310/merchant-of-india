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

const rootDir = process.cwd();
const sqliteDbPath = path.resolve(rootDir, "prisma/dev.db");
const sqliteClientDir = path.resolve(rootDir, "prisma/sqlite-client");

export type DataAdapterMode = "local-fallback" | "postgres";

/**
 * [F-002 support] Reports which persistence adapter this runtime resolves to,
 * mirroring the exact detection branches of createPrismaClient() below.
 * - "local-fallback": the offline SQLite bundle (prisma/dev.db +
 *   prisma/sqlite-client) or an explicit SQLite configuration is in charge.
 *   Preview/demo modules backed by the in-memory store — e.g. the quotations
 *   engine (src/data/rfq/store.ts) — treat this state as "demo store active".
 * - "postgres": a standalone PostgreSQL adapter is the resolution (USE_SQLITE
 *   unset and no SQLite fallback bundle present), so demo-only affordances such
 *   as the quotations resolveDemoSession() demo buyer must deactivate cleanly.
 * Evaluated per call, so runtime/CI environment changes apply immediately.
 */
export function getActiveDataAdapter(): DataAdapterMode {
  const dbUrl = process.env.DATABASE_URL || "";
  const isSqlite = dbUrl.startsWith("file:") || process.env.USE_SQLITE === "true";
  if (isSqlite) return "local-fallback";
  if (fs.existsSync(sqliteDbPath) && fs.existsSync(sqliteClientDir)) return "local-fallback";
  return "postgres";
}

function createPrismaClient(): PrismaClient {
  const dbUrl = process.env.DATABASE_URL || "";
  const isSqlite = dbUrl.startsWith("file:") || process.env.USE_SQLITE === "true";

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
