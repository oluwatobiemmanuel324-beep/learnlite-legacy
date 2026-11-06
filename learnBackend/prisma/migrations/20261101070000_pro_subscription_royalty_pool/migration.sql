ALTER TYPE "LedgerType" ADD VALUE IF NOT EXISTS 'PRO_SUBSCRIPTION';

ALTER TABLE "User"
  ADD COLUMN "isPro" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "proActivatedAt" TIMESTAMP(3),
  ADD COLUMN "proExpiresAt" TIMESTAMP(3);

CREATE TABLE "RoyaltyPool" (
  "id" TEXT NOT NULL,
  "balance" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "RoyaltyPool_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "RoyaltyLedger" (
  "id" TEXT NOT NULL,
  "poolId" TEXT NOT NULL,
  "amount" INTEGER NOT NULL,
  "source" TEXT NOT NULL,
  "reference" TEXT,
  "description" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RoyaltyLedger_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "RoyaltyLedger_reference_key" ON "RoyaltyLedger"("reference");
ALTER TABLE "RoyaltyLedger"
  ADD CONSTRAINT "RoyaltyLedger_poolId_fkey"
  FOREIGN KEY ("poolId") REFERENCES "RoyaltyPool"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
