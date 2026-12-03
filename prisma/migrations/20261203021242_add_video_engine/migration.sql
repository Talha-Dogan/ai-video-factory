-- CreateEnum
CREATE TYPE "VideoEngine" AS ENUM ('NATIVE', 'ANIMATE');

-- AlterTable
ALTER TABLE "Project" ADD COLUMN     "engine" "VideoEngine" NOT NULL DEFAULT 'NATIVE',
ADD COLUMN     "engineOptions" JSONB;

-- AlterTable
ALTER TABLE "RenderJob" ADD COLUMN     "engine" "VideoEngine" NOT NULL DEFAULT 'NATIVE',
ADD COLUMN     "engineVersion" TEXT;
