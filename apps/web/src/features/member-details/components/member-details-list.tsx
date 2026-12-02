import type { OwnDetails } from "../queries";

const rows = [
  { label: "E-mail", key: "email" },
  { label: "Imię", key: "firstName" },
  { label: "Nazwisko", key: "lastName" },
] as const satisfies readonly { label: string; key: keyof OwnDetails }[];

/**
 * The Member's details as a description list: read-only values, never disabled inputs, so
 * nothing looks editable (member-details spec, AC2). Long values wrap and are never cut.
 */
export function MemberDetailsList({ details }: { details: OwnDetails }) {
  return (
    <dl className="grid gap-5 rounded-xl border bg-card p-6 sm:grid-cols-[max-content_1fr] sm:gap-x-8">
      {rows.map((row) => (
        <div key={row.key} className="grid gap-y-1 sm:col-span-2 sm:grid-cols-subgrid">
          <dt className="text-muted-foreground">{row.label}</dt>
          <dd className="min-w-0 font-medium wrap-anywhere">{details[row.key]}</dd>
        </div>
      ))}
    </dl>
  );
}
