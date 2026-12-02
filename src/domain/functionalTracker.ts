// We watch Layer 2 whole-food benefits like berries, kefir, and cartilage over recent days so none get forgotten.
import { FUNCTIONAL_TAG_DEFINITIONS } from '../data/nutrients';
import type { FeedingSnapshot, FunctionalTagKey } from '../types/domain';

export interface FunctionalGroupStatus {
  tag: FunctionalTagKey;
  servingsInWindow: number;
  recommendedServings: number;
  lastServedAt: string | null;
  isMissingAlert: boolean;
  isBelowTarget: boolean;
}

export interface FunctionalCoverageReport {
  windowDays: number;
  groups: FunctionalGroupStatus[];
  missingTags: FunctionalTagKey[];
}

// We count how often each bioactive food group appeared in recent meals and alert when any group is missing.
export function evaluateFunctionalCoverage(
  snapshots: FeedingSnapshot[],
  windowDays: number = 7,
  referenceNowIso: string = new Date().toISOString(),
): FunctionalCoverageReport {
  const safeWindow = Math.max(1, windowDays);
  const nowMs = new Date(referenceNowIso).getTime();
  const cutoffMs = nowMs - safeWindow * 24 * 60 * 60 * 1000;

  const recentSnapshots = snapshots.filter((snap) => {
    const snapMs = new Date(snap.capturedAt).getTime();
    return snapMs >= cutoffMs && snapMs <= nowMs + 60_000;
  });

  const groups: FunctionalGroupStatus[] = [];
  const missingTags: FunctionalTagKey[] = [];

  for (const def of FUNCTIONAL_TAG_DEFINITIONS) {
    let servings = 0;
    let lastServedAt: string | null = null;

    for (const snap of recentSnapshots) {
      if (snap.functionalTagsPresent.includes(def.key)) {
        servings += 1;
        if (!lastServedAt || snap.capturedAt > lastServedAt) {
          lastServedAt = snap.capturedAt;
        }
      }
    }

    const scaledRecommended = Math.max(
      1,
      Math.round((def.recommendedWeeklyServings * safeWindow) / 7),
    );
    const isMissingAlert = servings === 0;
    if (isMissingAlert) {
      missingTags.push(def.key);
    }

    groups.push({
      tag: def.key,
      servingsInWindow: servings,
      recommendedServings: scaledRecommended,
      lastServedAt,
      isMissingAlert,
      isBelowTarget: servings < scaledRecommended,
    });
  }

  return {
    windowDays: safeWindow,
    groups,
    missingTags,
  };
}
