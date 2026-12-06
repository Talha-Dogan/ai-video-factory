-- CreateTable
CREATE TABLE "Skill" (
    "id" TEXT NOT NULL,
    "skillId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "upstreamRepository" TEXT,
    "upstreamCommit" TEXT,
    "license" TEXT NOT NULL,
    "requiredCapabilities" TEXT[],
    "requiredTools" TEXT[],
    "applicableAgents" "AgentRole"[],
    "applicableStyles" TEXT[],
    "promptFragments" JSONB NOT NULL,
    "inputSchema" JSONB,
    "outputSchema" JSONB,
    "runtimeRestrictions" JSONB,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Skill_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Skill_skillId_key" ON "Skill"("skillId");
