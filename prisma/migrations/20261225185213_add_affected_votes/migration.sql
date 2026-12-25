-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'AFFECTED_TOO';

-- AlterTable
ALTER TABLE "Complaint" ADD COLUMN     "affectedCount" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "AffectedVote" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "complaintId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "AffectedVote_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AffectedVote_userId_idx" ON "AffectedVote"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "AffectedVote_complaintId_userId_key" ON "AffectedVote"("complaintId", "userId");

-- AddForeignKey
ALTER TABLE "AffectedVote" ADD CONSTRAINT "AffectedVote_complaintId_fkey" FOREIGN KEY ("complaintId") REFERENCES "Complaint"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AffectedVote" ADD CONSTRAINT "AffectedVote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
