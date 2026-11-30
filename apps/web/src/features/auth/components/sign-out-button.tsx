import { Button } from "@/components/ui/button";
import { signOutAction } from "../actions";
import { WorkspaceIcon } from "./workspace-brand";

/** A POST form, so sign-out also works without JavaScript and is never a GET link. */
export function SignOutButton({ compact = false }: { compact?: boolean }) {
  return (
    <form action={signOutAction}>
      <Button type="submit" variant="ghost" size="sm" className={compact ? "size-11 p-0" : ""}>
        <WorkspaceIcon name="logout" />
        <span className={compact ? "sr-only" : undefined}>Wyloguj</span>
      </Button>
    </form>
  );
}
