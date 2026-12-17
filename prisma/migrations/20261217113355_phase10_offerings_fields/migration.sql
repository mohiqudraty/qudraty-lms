-- AlterTable
ALTER TABLE "course_offerings" ADD COLUMN     "description" TEXT,
ADD COLUMN     "ends_at" TIMESTAMP(3),
ADD COLUMN     "min_enrollment" INTEGER,
ADD COLUMN     "refund_policy" TEXT,
ADD COLUMN     "starts_at" TIMESTAMP(3);
