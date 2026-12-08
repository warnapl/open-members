// The rules for each answer `npm run setup` takes (club-setup first-install spec, step 3).
// The command checks each answer on its own as it arrives; the first-run screen packaging
// brings (D57) reuses the same schemas. Messages are codes, mapped to text by each surface
// (`messages.ts` for the command). Relative imports only: the command runs under jiti,
// which does not read the `@/` alias.
import {
  currencyFromCode,
  minorUnitDigits,
  moneyFromMinorUnits,
  yearlyRateFromMonthly,
  type CurrencyCode,
  type CurrencyError,
  type Money,
  type YearlyRateError,
} from "@open-members/core";
import { z } from "zod";
import {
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
  | YearlyRateError;

const CONTROL = /\p{Cc}/u;

/** The Operator's first or last name: trimmed, 1–100 characters, no control characters. */
export const personNameSchema = z
  .string()
  .trim()
  .min(1, "person.name_required" satisfies SetupAnswerError)
  .max(PERSON_NAME_MAX_LENGTH, "person.name_too_long" satisfies SetupAnswerError)
  .refine((name) => !CONTROL.test(name), {
    message: "person.name_control_character" satisfies SetupAnswerError,
  });

/**
 * The Operator's email, the sign-in: trimmed, valid as in the sign-in form, at most 254
 * characters, and lowercased, because Better Auth looks the email up lowercased at sign-in.
 */
export const operatorEmailSchema = z
  .string()
  .trim()
  .min(1, "email.required" satisfies SetupAnswerError)
  .max(EMAIL_MAX_LENGTH, "email.too_long" satisfies SetupAnswerError)
  .pipe(z.email({ error: "email.invalid" satisfies SetupAnswerError }))
  .transform((email) => email.toLowerCase());

/** A currency from the core's table, in any letter case: `pln` → `PLN`. */
export const currencySchema = z
  .string()
  .trim()
  .transform((text, ctx): CurrencyCode => {
    const currency = currencyFromCode(text.toUpperCase());
    if (!currency.ok) {
      ctx.addIssue({ code: "custom", message: currency.error satisfies SetupAnswerError });
      return z.NEVER;
    }
    return currency.value;
  });

/** The Rate as entered per month, and the yearly Rate stored (D58). */
export interface MonthlyRate {
  monthlyMinor: Money;
  yearlyMinor: Money;
}

/**
 * The monthly Rate as typed (`10`, `10,50`, `10.50`) in the currency's minor units. The
 * core's `yearlyRateFromMonthly` refuses a Rate that is not positive or whose twelvefold
 * `dues_rates.amount_minor` cannot hold.
 */
export function monthlyRateSchema(currency: CurrencyCode) {
  return z
    .string()
    .trim()
    .transform((text, ctx): MonthlyRate => {
      const fail = (error: SetupAnswerError) => {
        ctx.addIssue({ code: "custom", message: error });
        return z.NEVER;
      };
      const parsed = parseAmountText(text);
      if (!parsed.ok) return fail(parsed.error);
      const minor = toMinorUnits(parsed.value, minorUnitDigits(currency));
      if (!minor.ok) return fail(minor.error);
      // `toMinorUnits` already refused a negative or unsafe amount.
      const monthlyMinor = moneyFromMinorUnits(minor.value);
      if (!monthlyMinor.ok) return fail("amount.too_large");
      const yearlyMinor = yearlyRateFromMonthly(monthlyMinor.value);
      if (!yearlyMinor.ok) return fail(yearlyMinor.error);
      return { monthlyMinor: monthlyMinor.value, yearlyMinor: yearlyMinor.value };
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
