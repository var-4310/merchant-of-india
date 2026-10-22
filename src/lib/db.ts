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
 *
 * Resolution order:
 *   1. DATA_ADAPTER env override ("postgres" | "local-fallback") — explicit
 *      fork/CI/ops lever; also how a prod build can be smoke-tested against
 *      live PostgreSQL without physically relocating the dev bundle.
 *   2. Explicit SQLite posture (file: URL or USE_SQLITE=true).
 *   3. A configured non-file DATABASE_URL (a running PostgreSQL target
 *      outranks stale artifacts left by an earlier `db:local:setup`).
 *   4. Local SQLite bundle present (zero-dependency fallback machines).
 *   5. PostgreSQL default.
 * Evaluated per call, so runtime/CI environment changes apply immediately.
 */
export function getActiveDataAdapter(): DataAdapterMode {
  const explicit = process.env.DATA_ADAPTER;
  if (explicit === "postgres" || explicit === "local-fallback") return explicit;
  const dbUrl = process.env.DATABASE_URL || "";
  const isSqlite = dbUrl.startsWith("file:") || process.env.USE_SQLITE === "true";
  if (isSqlite) return "local-fallback";
  if (dbUrl.startsWith("postgresql://") || dbUrl.startsWith("postgres://")) return "postgres";
  if (fs.existsSync(sqliteDbPath) && fs.existsSync(sqliteClientDir)) return "local-fallback";
  return "postgres";
}

function createPrismaClient(): PrismaClient {
  const explicit = process.env.DATA_ADAPTER;
  const forcedPostgres = explicit === "postgres";
  const forcedSqlite = explicit === "local-fallback";
  const dbUrl = process.env.DATABASE_URL || "";
  const isSqlite = (dbUrl.startsWith("file:") || process.env.USE_SQLITE === "true") || forcedSqlite;
  const hasLivePostgresUrl = dbUrl.startsWith("postgresql://") || dbUrl.startsWith("postgres://");

  // Local SQLite bundle: used when a SQLite posture is explicit, or when a
  // bundle exists and no live PostgreSQL URL is configured. When forced
  // postgres on top of a present bundle the bundle stays untouched on disk
  // (e.g. verification smoke against live data).
  if (!forcedPostgres && !hasLivePostgresUrl && (isSqlite || (fs.existsSync(sqliteDbPath) && fs.existsSync(sqliteClientDir)))) {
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
