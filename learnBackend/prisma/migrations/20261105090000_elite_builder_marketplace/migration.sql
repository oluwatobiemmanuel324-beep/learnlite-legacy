-- Elite Builder marketplace and escrow foundation
CREATE TYPE "BuilderStatus" AS ENUM ('ACTIVE', 'UNAVAILABLE', 'EXPIRED');
CREATE TYPE "GigStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'UNDER_REVIEW', 'COMPLETED', 'DISPUTED');
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'ELITE_BUILDER';

ALTER TABLE "User"
  ADD COLUMN "builderStatus" "BuilderStatus" NOT NULL DEFAULT 'UNAVAILABLE',
  ADD COLUMN "languages" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "cvUrl" TEXT,
  ADD COLUMN "subscriptionExpiresAt" TIMESTAMP(3),
  ADD COLUMN "walletBalance" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "User" ADD COLUMN "requestedRole" "Role";

CREATE TABLE "GigDeal" (
  "id" TEXT NOT NULL,
  "instructorId" TEXT NOT NULL,
  "builderId" TEXT NOT NULL,
  "amount" DOUBLE PRECISION NOT NULL,
  "escrowStatus" "GigStatus" NOT NULL DEFAULT 'OPEN',
  "rawVideoUrl" TEXT,
  "deliveredAssets" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "GigDeal_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "GigDeal_builderId_escrowStatus_idx" ON "GigDeal"("builderId", "escrowStatus");
CREATE INDEX "GigDeal_instructorId_escrowStatus_idx" ON "GigDeal"("instructorId", "escrowStatus");
ALTER TABLE "GigDeal" ADD CONSTRAINT "GigDeal_instructorId_fkey" FOREIGN KEY ("instructorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GigDeal" ADD CONSTRAINT "GigDeal_builderId_fkey" FOREIGN KEY ("builderId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "GigApplication" (
  "id" TEXT NOT NULL,
  "instructorId" TEXT NOT NULL,
  "builderId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "amount" DOUBLE PRECISION NOT NULL,
  "status" "GigStatus" NOT NULL DEFAULT 'OPEN',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "GigApplication_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "GigApplication_builderId_status_idx" ON "GigApplication"("builderId", "status");
CREATE INDEX "GigApplication_instructorId_status_idx" ON "GigApplication"("instructorId", "status");
ALTER TABLE "GigApplication" ADD CONSTRAINT "GigApplication_builderId_fkey" FOREIGN KEY ("builderId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
