import * as fs from "fs";
import * as path from "path";
import { execSync } from "child_process";

/**
 * Merchant of India - Local Database Provisioner
 * Converts primary PostgreSQL schema into SQLite compatible schema for offline local development
 * without requiring Docker or a local PostgreSQL daemon.
 */
function setupLocalDatabase() {
  console.log("🛠️  [Local DB Setup] Configuring local SQLite database for development...");

  const rootDir = process.cwd();
  const prismaDir = path.join(rootDir, "prisma");
  const pgSchemaPath = path.join(prismaDir, "schema.prisma");
  const sqliteSchemaPath = path.join(prismaDir, "schema.sqlite.prisma");

  if (!fs.existsSync(pgSchemaPath)) {
    throw new Error(`Prisma schema not found at: ${pgSchemaPath}`);
  }

  const pgSchema = fs.readFileSync(pgSchemaPath, "utf8");

  // Adapt PostgreSQL schema types to SQLite
  let sqliteSchema = pgSchema.replace('provider = "postgresql"', 'provider = "sqlite"');
  sqliteSchema = sqliteSchema.replace(/String\[\]\s+@default\(\[\]\)/g, 'String @default("[]")');
  sqliteSchema = sqliteSchema.replace(/Json\?/g, 'String?');
  
  // Custom generator destination for SQLite Client so the main @prisma/client remains target-ready for PostgreSQL
  sqliteSchema = sqliteSchema.replace(
    'provider = "prisma-client-js"',
    'provider = "prisma-client-js"\n  output   = "./sqlite-client"'
  );

  fs.writeFileSync(sqliteSchemaPath, sqliteSchema);
  console.log("📝  Created SQLite compatible schema at prisma/schema.sqlite.prisma");

  try {
    // Generate SQLite client
    console.log("⚙️  Generating dedicated SQLite Prisma client...");
    execSync(`npx prisma generate --schema "${sqliteSchemaPath}"`, {
      stdio: "inherit",
      cwd: rootDir,
    });

    // Push database schema
    const localDbPath = path.join(prismaDir, "dev.db");
    const localDbUrl = `file:${localDbPath}`;
    console.log(`🚀  Pushing database schema to SQLite: ${localDbUrl}`);
    execSync(`npx prisma db push --schema "${sqliteSchemaPath}" --skip-generate`, {
      stdio: "inherit",
      cwd: rootDir,
      env: { ...process.env, DATABASE_URL: localDbUrl },
    });

    console.log("✅  Local SQLite database ready at prisma/dev.db!");
  } finally {
    // Keep schema.sqlite.prisma for inspecting or future migrations, or cleanup if needed
  }
}

if (require.main === module) {
  setupLocalDatabase();
}
