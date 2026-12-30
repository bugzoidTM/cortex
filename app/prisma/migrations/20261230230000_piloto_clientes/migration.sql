-- CreateEnum
CREATE TYPE "EditorialPlanStatus" AS ENUM ('PLANNING', 'READY', 'FAILED');

-- CreateEnum
CREATE TYPE "EditorialPostStatus" AS ENUM ('WRITING', 'REVIEWING', 'BLOCKED', 'READY', 'SENT', 'CHANGES', 'APPROVED', 'SCHEDULED', 'FAILED', 'DISCARDED');

-- AlterTable
ALTER TABLE "Session" ADD COLUMN     "activeTenantId" TEXT;

-- AlterTable
ALTER TABLE "Publication" ADD COLUMN     "editorialPostId" TEXT;

-- AlterTable
ALTER TABLE "MediaAsset" ADD COLUMN     "keep" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "ClientProfile" (
    "tenantId" TEXT NOT NULL,
    "profession" TEXT NOT NULL,
    "professionalName" TEXT NOT NULL,
    "registration" TEXT NOT NULL DEFAULT '',
    "areas" TEXT NOT NULL,
    "networks" TEXT[] DEFAULT ARRAY['linkedin']::TEXT[],
    "weekdays" INTEGER[] DEFAULT ARRAY[1, 3, 5]::INTEGER[],
    "postTime" TEXT NOT NULL DEFAULT '09:00',
    "primaryColor" TEXT NOT NULL DEFAULT '#14213D',
    "accentColor" TEXT NOT NULL DEFAULT '#C8A24A',
    "logoAssetId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClientProfile_pkey" PRIMARY KEY ("tenantId")
);

-- CreateTable
CREATE TABLE "EditorialPlan" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "startsOn" TEXT NOT NULL,
    "guidance" TEXT NOT NULL DEFAULT '',
    "status" "EditorialPlanStatus" NOT NULL DEFAULT 'PLANNING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lockedAt" TIMESTAMP(3),
    "retryAt" TIMESTAMP(3),
    "error" TEXT,
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EditorialPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EditorialPost" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "theme" TEXT NOT NULL,
    "angle" TEXT NOT NULL DEFAULT '',
    "networks" TEXT[],
    "scheduledFor" TIMESTAMP(3) NOT NULL,
    "linkedinText" TEXT NOT NULL DEFAULT '',
    "instagramText" TEXT NOT NULL DEFAULT '',
    "artTitle" TEXT NOT NULL DEFAULT '',
    "mediaAssetId" TEXT,
    "status" "EditorialPostStatus" NOT NULL DEFAULT 'WRITING',
    "findings" JSONB NOT NULL DEFAULT '[]',
    "releaseNote" TEXT,
    "contentHash" TEXT NOT NULL DEFAULT '',
    "version" INTEGER NOT NULL DEFAULT 0,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lockedAt" TIMESTAMP(3),
    "retryAt" TIMESTAMP(3),
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EditorialPost_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EditorialDecision" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "linkId" TEXT,
    "action" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "comment" TEXT,
    "contentHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EditorialDecision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClientLink" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "planId" TEXT,
    "kind" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "createdByUserId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClientLink_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EditorialPlan_status_retryAt_idx" ON "EditorialPlan"("status", "retryAt");

-- CreateIndex
CREATE UNIQUE INDEX "EditorialPlan_tenantId_startsOn_key" ON "EditorialPlan"("tenantId", "startsOn");

-- CreateIndex
CREATE INDEX "EditorialPost_planId_position_idx" ON "EditorialPost"("planId", "position");

-- CreateIndex
CREATE INDEX "EditorialPost_status_retryAt_idx" ON "EditorialPost"("status", "retryAt");

-- CreateIndex
CREATE INDEX "EditorialPost_tenantId_scheduledFor_idx" ON "EditorialPost"("tenantId", "scheduledFor");

-- CreateIndex
CREATE INDEX "EditorialDecision_postId_createdAt_idx" ON "EditorialDecision"("postId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ClientLink_tokenHash_key" ON "ClientLink"("tokenHash");

-- CreateIndex
CREATE INDEX "ClientLink_tenantId_kind_idx" ON "ClientLink"("tenantId", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "Publication_editorialPostId_platform_key" ON "Publication"("editorialPostId", "platform");

-- AddForeignKey
ALTER TABLE "Publication" ADD CONSTRAINT "Publication_editorialPostId_fkey" FOREIGN KEY ("editorialPostId") REFERENCES "EditorialPost"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientProfile" ADD CONSTRAINT "ClientProfile_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EditorialPlan" ADD CONSTRAINT "EditorialPlan_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EditorialPost" ADD CONSTRAINT "EditorialPost_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EditorialPost" ADD CONSTRAINT "EditorialPost_planId_fkey" FOREIGN KEY ("planId") REFERENCES "EditorialPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EditorialDecision" ADD CONSTRAINT "EditorialDecision_postId_fkey" FOREIGN KEY ("postId") REFERENCES "EditorialPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientLink" ADD CONSTRAINT "ClientLink_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientLink" ADD CONSTRAINT "ClientLink_planId_fkey" FOREIGN KEY ("planId") REFERENCES "EditorialPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

