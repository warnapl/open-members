import { z } from "zod";

// The Organization's name (club-setup first-install spec, step 3). `npm run setup` sets it;
// #125 renames it with the same rule. Messages are codes: each surface maps them to its own
// text (the setup command in English, the app in Polish).

export const ORGANIZATION_NAME_MAX_LENGTH = 120;

export type OrganizationNameError =
  | "organization.name_required"
  | "organization.name_too_long"
  | "organization.name_control_character";

const CONTROL = /\p{Cc}/u;

/** Trimmed, 1–120 characters, no control characters. */
export const organizationNameSchema = z
  .string()
  .trim()
  .min(1, "organization.name_required" satisfies OrganizationNameError)
  .max(ORGANIZATION_NAME_MAX_LENGTH, "organization.name_too_long" satisfies OrganizationNameError)
  .refine((name) => !CONTROL.test(name), {
    message: "organization.name_control_character" satisfies OrganizationNameError,
  });
