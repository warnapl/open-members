import { formatCalendarDate } from "@/features/dates/format";
import { formatMembershipNumber } from "@/features/members/membership-number";
import type { OwnCard } from "../queries";

/**
 * The Member's card on the panel home (member card spec, PR 2): the number, the name and
 * „Składka opłacona do”, read only, as a description list so each value is read with its
 * label. A known date has no status colour: without a status (Q3), green would tell a Member
 * whose date passed long ago that all is well. With no paid year the words carry the meaning
 * and the attention colour only repeats it (Q2). Long names wrap and are never cut.
 */
export function MemberCard({ card }: { card: OwnCard }) {
  return (
    <section
      aria-labelledby="member-card-title"
      className="w-full rounded-xl border border-t-4 border-border border-t-primary bg-card p-6 sm:p-8"
    >
      <h2 id="member-card-title" className="text-lg font-semibold">
        Karta członkowska
      </h2>
      <dl className="mt-6 grid gap-6 sm:grid-cols-2">
        <div className="grid gap-y-1">
          <dt className="text-muted-foreground">Numer członkowski</dt>
          <dd className="font-mono text-xl font-semibold tabular-nums">
            {formatMembershipNumber(card.membershipNumber)}
          </dd>
        </div>
        <div className="grid gap-y-1">
          <dt className="text-muted-foreground">Imię i nazwisko</dt>
          <dd className="min-w-0 font-medium wrap-anywhere">
            {card.firstName} {card.lastName}
          </dd>
        </div>
        <div className="grid gap-y-2 border-t pt-6 sm:col-span-2">
          <dt className="text-muted-foreground">Składka opłacona do</dt>
          {card.paidThrough === null ? (
            <dd className="text-2xl font-semibold tracking-tight text-attention">
              brak opłaconej składki
            </dd>
          ) : (
            <dd className="text-3xl font-semibold tracking-tight tabular-nums">
              {formatCalendarDate(card.paidThrough)}
            </dd>
          )}
        </div>
      </dl>
    </section>
  );
}
