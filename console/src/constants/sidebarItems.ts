export const FIXED_SIDEBAR_ITEM_IDS = [
  "core.inbox",
  "core.learning-tutor",
  "core.learning-ask",
  "core.learning-explain",
  "core.learning-practice",
  "core.learning-plan",
  "core.learning-progress",
  "core.learning-materials",
] as const;

export function isFixedSidebarItemId(itemId: string): boolean {
  return FIXED_SIDEBAR_ITEM_IDS.some((fixedId) => fixedId === itemId);
}
