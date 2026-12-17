-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "SessionStatus" ADD VALUE 'CONFIRMED';
ALTER TYPE "SessionStatus" ADD VALUE 'NO_SHOW';

-- AlterTable
ALTER TABLE "sessions" ADD COLUMN     "description" TEXT,
ADD COLUMN     "external_meeting_id" TEXT;
