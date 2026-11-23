import { connection } from "next/server";
import { Suspense } from "react";
import { checkDatabase } from "@/server/health";

const upcoming = [
  {
    title: "Panel członka",
    description:
      "Wirtualna karta członkowska, data „Składka opłacona do” i historia własnych wpłat.",
  },
  {
    title: "Panel zarządu",
    description: "Lista członków, rejestr przelewów, import CSV i rozliczanie wpłat.",
  },
];

export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-10 px-6 py-20">
      <header className="flex flex-col gap-3">
        <p className="text-sm font-medium uppercase tracking-wide text-attention">
          Wersja rozwojowa
        </p>
        <h1 className="text-4xl font-semibold tracking-tight">Open Members</h1>
        <p className="text-lg text-muted-foreground">
          Kartoteka członków i rozliczanie składek dla klubów i stowarzyszeń.
        </p>
      </header>

      <section aria-labelledby="status-heading" className="flex flex-col gap-3">
        <h2 id="status-heading" className="text-sm font-semibold text-muted-foreground">
          Stan systemu
        </h2>
        <div className="rounded-lg border p-4">
          <Suspense fallback={<StatusRow label="Baza danych" value="sprawdzanie…" tone="muted" />}>
            <DatabaseStatusRow />
          </Suspense>
        </div>
      </section>

      <section aria-labelledby="upcoming-heading" className="flex flex-col gap-3">
        <h2 id="upcoming-heading" className="text-sm font-semibold text-muted-foreground">
          W przygotowaniu
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {upcoming.map((item) => (
            <li key={item.title} className="rounded-lg border border-dashed p-4">
              <p className="font-medium">{item.title}</p>
              <p className="mt-1 text-sm text-muted-foreground">{item.description}</p>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

async function DatabaseStatusRow() {
  await connection();
  const status = await checkDatabase();
  return status === "ok" ? (
    <StatusRow label="Baza danych" value="połączona" tone="ok" />
  ) : (
    <StatusRow label="Baza danych" value="niedostępna (uruchom: npm run db:up)" tone="error" />
  );
}

function StatusRow({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "ok" | "error" | "muted";
}) {
  const toneClass = {
    ok: "text-success",
    error: "text-destructive",
    muted: "text-muted-foreground",
  }[tone];

  return (
    <p className="flex items-center justify-between gap-4 text-sm">
      <span>{label}</span>
      <span className={`font-medium ${toneClass}`} data-testid="database-status">
        {value}
      </span>
    </p>
  );
}
