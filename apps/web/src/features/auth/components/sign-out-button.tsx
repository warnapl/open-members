import { Button } from "@/components/ui/button";
import { signOutAction } from "../actions";

/** A POST form, so sign-out also works without JavaScript and is never a GET link. */
export function SignOutButton() {
  return (
    <form action={signOutAction}>
      <Button type="submit" variant="ghost" size="sm">
        Wyloguj
      </Button>
    </form>
  );
}
