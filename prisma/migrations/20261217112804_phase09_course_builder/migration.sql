-- AlterEnum
ALTER TYPE "CourseStatus" ADD VALUE 'REJECTED';

-- AlterTable
ALTER TABLE "courses" ADD COLUMN     "created_by_id" TEXT,
ADD COLUMN     "learning_objectives" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "requirements" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "subcategory_id" TEXT,
ADD COLUMN     "target_audience" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "lessons" ADD COLUMN     "description" TEXT;

-- AddForeignKey
ALTER TABLE "courses" ADD CONSTRAINT "courses_subcategory_id_fkey" FOREIGN KEY ("subcategory_id") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;
