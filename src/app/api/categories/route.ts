import { NextResponse } from "next/server";
import { listCatalogCategories } from "@/modules/listings/catalog-reads";

/**
 * [Phase 1 cutover — read paths] PostgreSQL adapter: seeded category tree from
 * the database. local-fallback adapter: unchanged static taxonomy.
 */
export async function GET() {
  const { source, categories } = await listCatalogCategories();

  return NextResponse.json({
    success: true,
    data: categories,
    meta: {
      dataAdapter: source,
      total: categories.length,
      timestamp: new Date().toISOString(),
    },
  });
}
