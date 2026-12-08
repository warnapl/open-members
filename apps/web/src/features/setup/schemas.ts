// The rules for each answer `npm run setup` takes (club-setup first-install spec, step 3).
// The command checks each answer on its own as it arrives; the first-run screen packaging
// brings (D57) reuses the same schemas. Messages are codes, mapped to text by each surface
// (`messages.ts` for the command). Relative imports only: the command runs under jiti,
// which does not read the `@/` alias.
import {
  currencyFromCode,
  minorUnitDigits,
  type CurrencyCode,
  type CurrencyError,
} from "@open-members/core";
import { z } from "zod";
import {
  MAX_MINOR_UNITS,
  parseAmountText,
  toMinorUnits,
  type AmountConversionError,
  type AmountParseError,
} from "../money/amount";
import type { OrganizationNameError } from "../organization/schemas";

export { organizationNameSchema } from "../organization/schemas";

export const PERSON_NAME_MAX_LENGTH = 100;
export const EMAIL_MAX_LENGTH = 254;

export type SetupAnswerError =
  | OrganizationNameError
  | "person.name_required"
  | "person.name_too_long"
  | "person.name_control_character"
  | "email.required"
  | "email.too_long"
  | "email.invalid"
  | CurrencyError
  | AmountParseError
  | AmountConversionError
  | "rate.not_positive"
  | "rate.yearly_too_large";

const CONTROL = /\p{Cc}/u;

function code(error: SetupAnswerError): string {
  return error;
}

/** The Operator's first or last name: trimmed, 1–100 characters, no control characters. */
export const personNameSchema = z
  .string()
  .trim()
  .min(1, code("person.name_required"))
  .max(PERSON_NAME_MAX_LENGTH, code("person.name_too_long"))
  .refine((name) => !CONTROL.test(name), { message: code("person.name_control_character") });

/**
 * The Operator's email, the sign-in: trimmed, valid as in the sign-in form, at most 254
 * characters, and lowercased, because Better Auth looks the email up lowercased at sign-in.
 */
export const operatorEmailSchema = z
  .string()
  .trim()
  .min(1, code("email.required"))
  .max(EMAIL_MAX_LENGTH, code("email.too_long"))
  .pipe(z.email({ error: code("email.invalid") }))
  .transform((email) => email.toLowerCase());

/** A currency from the core's table, in any letter case: `pln` → `PLN`. */
export const currencySchema = z
  .string()
  .trim()
  .transform((text, ctx): CurrencyCode => {
    const currency = currencyFromCode(text.toUpperCase());
    if (!currency.ok) {
      ctx.addIssue({ code: "custom", message: code(currency.error) });
      return z.NEVER;
    }
    return currency.value;
  });

/** The Rate as entered per month, and the yearly Rate stored (D58), in minor units. */
export interface MonthlyRate {
  monthly: bigint;
  yearly: bigint;
}

/**
 * The monthly Rate as typed (`10`, `10,50`, `10.50`) in the currency's minor units: positive,
 * with twelve times it within `MAX_MINOR_UNITS`, the range `dues_rates.amount_minor` holds.
 */
export function monthlyRateSchema(currency: CurrencyCode) {
  return z
    .string()
    .trim()
    .transform((text, ctx): MonthlyRate => {
      const fail = (error: SetupAnswerError) => {
        ctx.addIssue({ code: "custom", message: code(error) });
        return z.NEVER;
      };
      const parsed = parseAmountText(text);
      if (!parsed.ok) return fail(parsed.error);
      const minor = toMinorUnits(parsed.value, minorUnitDigits(currency));
      if (!minor.ok) return fail(minor.error);
      if (minor.value === 0) return fail("rate.not_positive");
      const monthly = BigInt(minor.value);
      const yearly = monthly * 12n;
      if (yearly > MAX_MINOR_UNITS) return fail("rate.yearly_too_large");
      return { monthly, yearly };
    });
}

/** Everything setup writes, each answer already checked. The password meets the policy. */
export interface SetupInput {
  slug: string;
  organizationName: string;
  currency: CurrencyCode;
  rate: MonthlyRate;
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}
