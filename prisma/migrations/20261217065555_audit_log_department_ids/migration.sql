-- AlterTable
ALTER TABLE "AuditLog" ADD COLUMN     "fromDepartmentId" TEXT,
ADD COLUMN     "toDepartmentId" TEXT;

-- CreateIndex
CREATE INDEX "AuditLog_fromDepartmentId_action_idx" ON "AuditLog"("fromDepartmentId", "action");

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_fromDepartmentId_fkey" FOREIGN KEY ("fromDepartmentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_toDepartmentId_fkey" FOREIGN KEY ("toDepartmentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE;
