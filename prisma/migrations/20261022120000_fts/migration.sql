-- Full-Text Search (FTS) indexes for marketplace discovery — Agent A1, Phase 1.
--
-- PostgreSQL-only: tsvector GIN indexes power keyword search over the unified
-- product/service catalog (ADR-003: no external search cluster at this scale).
--
-- SQLite notice: the local-offline fallback (prisma/dev.db via
-- scripts/setup-local-db.ts) is provisioned with `prisma db push` against the
-- transpiled SQLite schema and never replays prisma/migrations. That is the
-- designed guard — SQLite simply skips this file; nothing to do at runtime.
-- "Appropriate to the schema": there is no tags column on listings today, so
-- the catalog keyword surface is title + description (weighted), category
-- names, seller business names, and the serviceAreas text[] array (location
-- affinity for service listings). Revisit when a tags column ships.

-- NOTE: compound expressions as index elements need an extra layer of
-- parentheses in PostgreSQL's index grammar ("( <expr> )" element brackets are
-- consumed at the first inner close-paren).

CREATE INDEX IF NOT EXISTS "listings_fts_title_desc_idx"
    ON "listings" USING "gin" ((
        setweight(to_tsvector('english', coalesce("title", '')), 'A')
        || setweight(to_tsvector('english', coalesce("description", '')), 'B')
    ));

CREATE INDEX IF NOT EXISTS "categories_fts_name_desc_idx"
    ON "categories" USING "gin" ((
        setweight(to_tsvector('english', coalesce("name", '')), 'A')
        || setweight(to_tsvector('english', coalesce("description", '')), 'B')
    ));

CREATE INDEX IF NOT EXISTS "business_profiles_fts_name_idx"
    ON "business_profiles" USING "gin" (to_tsvector('english', coalesce("businessName", '')));

CREATE INDEX IF NOT EXISTS "listings_service_areas_gin_idx"
    ON "listings" USING "gin" ("serviceAreas");
