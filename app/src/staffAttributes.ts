// The attributes of a member of staff by group, in the order FM lists them: what his profile and Freeze by attribute
// share.

import type { StaffAttributeKey } from "./labels";

export const COACHING: StaffAttributeKey[] = [
  "attacking", "defending", "fitness", "goalkeeping", "possession", "set_pieces", "tactical", "technical",
  "working_with_youngsters",
];
export const MENTAL: StaffAttributeKey[] = ["authority", "determination", "motivating", "people_management"];
export const KNOWLEDGE: StaffAttributeKey[] = [
  "data_analysis", "judging_ability", "judging_potential", "judging_staff", "negotiating", "tactical_knowledge",
];
export const MEDICAL: StaffAttributeKey[] = ["physiotherapy", "sports_science"];
