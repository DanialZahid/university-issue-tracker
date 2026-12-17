-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AuditAction" ADD VALUE 'INFO_REQUESTED';
ALTER TYPE "AuditAction" ADD VALUE 'SUBMITTER_UPDATE';
ALTER TYPE "AuditAction" ADD VALUE 'WITHDRAWN';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationType" ADD VALUE 'INFO_REQUESTED';
ALTER TYPE "NotificationType" ADD VALUE 'SUBMITTER_UPDATE';
ALTER TYPE "NotificationType" ADD VALUE 'COMPLAINT_WITHDRAWN';

-- AlterTable
ALTER TABLE "Complaint" ADD COLUMN     "infoRequestedAt" TIMESTAMP(3),
ADD COLUMN     "withdrawnAt" TIMESTAMP(3);
