-- AlterTable
ALTER TABLE "assignment_submissions" ADD COLUMN     "status" TEXT NOT NULL DEFAULT 'SUBMITTED';

-- AlterTable
ALTER TABLE "assignments" ADD COLUMN     "allow_resubmission" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "resource_key" TEXT;

-- AlterTable
ALTER TABLE "certificates" ADD COLUMN     "template_key" TEXT NOT NULL DEFAULT 'qudraty-classic';

-- AlterTable
ALTER TABLE "quiz_attempts" ADD COLUMN     "expires_at" TIMESTAMP(3),
ADD COLUMN     "manual_score_bonus" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "needs_manual_grading" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "question_ids" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "quizzes" ADD COLUMN     "instructions" TEXT,
ADD COLUMN     "question_sample_size" INTEGER,
ADD COLUMN     "randomize_questions" BOOLEAN NOT NULL DEFAULT false;
