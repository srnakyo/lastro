export const REQUIREMENT_STATUSES = [
  "captured",
  "specified",
  "approved",
  "building",
  "verified",
  "previewed",
  "delivered",
  "accepted",
  "reopened",
  "dropped",
] as const;
export type RequirementStatus = (typeof REQUIREMENT_STATUSES)[number];

export const SOURCE_KINDS = ["docx", "pdf", "chat", "audio", "video", "image", "meeting", "text"] as const;
export const ROLES = ["client", "dev", "team"] as const;
export const DECISION_KINDS = ["assumption", "decision", "client_answer"] as const;
export const DECISION_STATUSES = ["proposed", "confirmed", "overturned"] as const;
export const TRIAGES = ["bug", "config", "missing_data", "usage", "improvement", "not_a_defect"] as const;
export const INCIDENT_CAUSES = ["spec_gap", "implementation", "regression", "client_change", "environment"] as const;
export const BILLINGS = ["fix", "courtesy", "quote"] as const;
export const LANGUAGES = ["en", "pt-BR"] as const;
export type Language = (typeof LANGUAGES)[number];

/** Where a criterion shows, which decides its test: on a screen (browser test), a rule (unit test), data (integration test). */
export const CRITERION_CHECKS = ["screen", "rule", "data"] as const;
export type CriterionCheck = (typeof CRITERION_CHECKS)[number];

/** The stages of a delivery: scope and requirements once, then plan to production each loop. */
export const DELIVERY_STAGES = ["scope", "requirements", "plan", "build", "local_test", "review", "merge", "production", "done"] as const;
export type DeliveryStage = (typeof DELIVERY_STAGES)[number];

/** The fixed scope questions of a delivery, in order. */
export const SCOPE_QUESTIONS = ["problem", "scope", "rules", "trust", "size"] as const;
export type ScopeQuestion = (typeof SCOPE_QUESTIONS)[number];
