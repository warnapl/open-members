"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { FormError } from "@/components/ui/form-error";
import { Input } from "@/components/ui/input";
import { signInAction } from "../actions";
import { initialSignInState, signInErrorMessages } from "../schemas";

/**
 * Email and password form. It posts to `signInAction`, so it also works without
 * JavaScript (progressive enhancement). There is deliberately no sign-up or
 * "forgot password" link: accounts come from the demo seed (spec, Q7).
 */
export function SignInForm() {
  const [state, formAction, pending] = useActionState(signInAction, initialSignInState);

  const fieldErrors = state.status === "error" ? (state.fieldErrors ?? {}) : {};
  const formMessage =
    state.status === "error" && state.error !== "auth.invalid_input"
      ? signInErrorMessages[state.error]
      : null;
  const emailInvalid = (fieldErrors.email?.length ?? 0) > 0;
  const passwordInvalid = (fieldErrors.password?.length ?? 0) > 0;

  return (
    <form action={formAction} noValidate className="flex flex-col gap-6">
      <FormError id="sign-in-error" message={formMessage} />
      <FieldGroup>
        <Field data-invalid={emailInvalid || undefined}>
          <FieldLabel htmlFor="email">E-mail</FieldLabel>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            defaultValue={state.status === "error" ? state.email : ""}
            aria-invalid={emailInvalid || undefined}
            aria-describedby={emailInvalid ? "email-error" : undefined}
          />
          <FieldError id="email-error" errors={fieldErrors.email} />
        </Field>
        <Field data-invalid={passwordInvalid || undefined}>
          <FieldLabel htmlFor="password">Hasło</FieldLabel>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            aria-invalid={passwordInvalid || undefined}
            aria-describedby={passwordInvalid ? "password-error" : undefined}
          />
          <FieldError id="password-error" errors={fieldErrors.password} />
        </Field>
      </FieldGroup>
      <Button type="submit" size="lg" disabled={pending}>
        Zaloguj się
      </Button>
    </form>
  );
}
