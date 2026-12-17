-- AlterTable
ALTER TABLE "course_sections" ADD COLUMN     "unlock_after_days" INTEGER;

-- AlterTable
ALTER TABLE "lesson_progresses" ADD COLUMN     "last_accessed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateIndex
CREATE INDEX "lesson_progresses_enrollment_id_last_accessed_at_idx" ON "lesson_progresses"("enrollment_id", "last_accessed_at");
