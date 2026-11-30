-- CreateTable
CREATE TABLE "UnlockService" (
    "id" TEXT NOT NULL,
    "device" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "priceUsdCents" INTEGER NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "requiresOwnershipProof" BOOLEAN NOT NULL DEFAULT true,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UnlockService_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "UnlockService_active_order_idx" ON "UnlockService"("active", "order");

-- Seed the first legitimate service: official IMEI network unlock, which
-- restores full carrier signal on a phone locked to a network. Guarded so a
-- re-run never duplicates it.
INSERT INTO "UnlockService" ("id", "device", "title", "priceUsdCents", "description", "requiresOwnershipProof", "active", "order", "createdAt", "updatedAt")
SELECT gen_random_uuid(), 'iPhone 16', 'Network / Carrier Unlock (IMEI)', 10000,
  'Official IMEI network unlock for an iPhone 16 locked to a carrier, so it works on any network with full signal. Permanent and done through the carrier, no jailbreak. We need the IMEI and proof the phone is yours and not reported lost, stolen or blacklisted.',
  true, true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "UnlockService" WHERE "device" = 'iPhone 16' AND "title" = 'Network / Carrier Unlock (IMEI)');
