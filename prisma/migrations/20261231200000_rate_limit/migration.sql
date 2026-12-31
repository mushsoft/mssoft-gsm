-- CreateTable
CREATE TABLE "RateLimit" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "resetAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "RateLimit_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE INDEX "RateLimit_resetAt_idx" ON "RateLimit"("resetAt");

-- Only the app's own database connection may use this table. Without this,
-- Supabase's public API could let a visitor read it or reset their own limit.
ALTER TABLE "RateLimit" ENABLE ROW LEVEL SECURITY;
