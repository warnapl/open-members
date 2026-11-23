import { connection } from "next/server";
import { checkDatabase } from "@/server/health";

// Liveness and readiness probe for Docker and hosting platforms. No authentication, no personal data.
export async function GET() {
  // Run at request time; with Cache Components a GET handler would otherwise be prerendered.
  await connection();
  const database = await checkDatabase();
  const healthy = database === "ok";

  return Response.json(
    { status: healthy ? "ok" : "degraded", database },
    { status: healthy ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
