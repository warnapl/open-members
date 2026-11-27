// How an Operator page names and orders Members: the settle form's picker (settle-transfer
// spec, P03) and the deletion confirmation (edit-transfer spec, section 3) share it.
import { formatMembershipNumber } from "./membership-number";

export interface LabelledProfile {
  firstName: string;
  lastName: string;
  membershipNumber: number;
}

/** „Nowak Ewa (#0001)”: last name first, then the formatted membership number. */
export function memberLabel(profile: LabelledProfile): string {
  return `${profile.lastName} ${profile.firstName} (${formatMembershipNumber(profile.membershipNumber)})`;
}

const polish = new Intl.Collator("pl");

/** By last name, then first name, then membership number (settle-transfer spec, section 3). */
export function compareProfiles(left: LabelledProfile, right: LabelledProfile): number {
  return (
    polish.compare(left.lastName, right.lastName) ||
    polish.compare(left.firstName, right.firstName) ||
    left.membershipNumber - right.membershipNumber
  );
}
