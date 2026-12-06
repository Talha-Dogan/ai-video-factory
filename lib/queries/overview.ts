import { db } from "@/lib/db";
import type { ProjectStatus } from "@/generated/prisma/client";

function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export const ACTIVE_PROJECT_STATUSES: ProjectStatus[] = [
  "QUEUED",
  "TREND_SCANNING",
  "TREND_ANALYSIS",
  "TOPIC_SELECTION",
  "RESEARCHING",
  "CONCEPT_GENERATING",
  "SCRIPT_REVIEW",
  "VOICE_GENERATING",
  "AUDIO_ANALYZING",
  "STORYBOARD_BUILDING",
  "SCENE_SPEC_GENERATING",
  "SCENE_RENDERING",
  "TIMELINE_BUILDING",
  "RENDERING",
  "QUALITY_CHECK",
  "REVIEW_REQUIRED",
];

export async function getOverviewStats() {
  const todayStart = startOfToday();

  const [
    totalTrendCandidates,
    todaysTrendCandidates,
    trendsAwaitingSelection,
    activeProjects,
    scriptsGenerated,
    voiceoversGenerated,
    scenesRendering,
    activeRenderJobs,
    completedVideos,
    failedProjects,
    todaysUsage,
    activeCostAgg,
    actualCostAgg,
    recentActivity,
  ] = await Promise.all([
    db.trendCandidate.count(),
    db.trendCandidate.count({ where: { discoveredAt: { gte: todayStart } } }),
    db.trendCandidate.count({ where: { status: "PENDING" } }),
    db.project.count({ where: { status: { in: ACTIVE_PROJECT_STATUSES } } }),
    db.script.count(),
    db.audioAsset.count(),
    db.scene.count({ where: { status: "RENDERING" } }),
    db.renderJob.count({ where: { status: "RUNNING" } }),
    db.generatedVideo.count(),
    db.project.count({ where: { status: "FAILED" } }),
    db.apiUsage.aggregate({
      where: { createdAt: { gte: todayStart } },
      _sum: { costUsd: true },
    }),
    db.project.aggregate({
      where: { status: { in: ACTIVE_PROJECT_STATUSES } },
      _sum: { estimatedCost: true },
    }),
    db.project.aggregate({ _sum: { actualCost: true } }),
    db.activityLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 10,
      include: { project: { select: { title: true } } },
    }),
  ]);

  return {
    totalTrendCandidates,
    todaysTrendCandidates,
    trendsAwaitingSelection,
    activeProjects,
    scriptsGenerated,
    voiceoversGenerated,
    scenesRendering,
    activeRenderJobs,
    completedVideos,
    failedProjects,
    dailyUsageCost: Number(todaysUsage._sum.costUsd ?? 0),
    estimatedActiveCost: Number(activeCostAgg._sum.estimatedCost ?? 0),
    actualTotalCost: Number(actualCostAgg._sum.actualCost ?? 0),
    recentActivity,
  };
}

export type OverviewStats = Awaited<ReturnType<typeof getOverviewStats>>;
