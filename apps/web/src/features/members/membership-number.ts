/**
 * `42` → `#0042`, `10000` → `#10000` (D09; sign-in spec Q12): padded to at least four
 * digits, with no upper bound. Throws for a value that is not a positive safe integer; the
 * database's `CHECK (membership_number > 0)` makes that a programming error.
 */
export function formatMembershipNumber(membershipNumber: number): string {
  if (!Number.isSafeInteger(membershipNumber) || membershipNumber <= 0) {
    throw new RangeError("Membership number must be a positive safe integer");
  }
  return `#${String(membershipNumber).padStart(4, "0")}`;
}
