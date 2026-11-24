import { z } from "zod";

// Field messages describe the input only. They never reveal whether an account exists.
export const signInInputSchema = z.object({
  email: z
    .string({ error: "Podaj adres e-mail." })
    .trim()
    .min(1, "Podaj adres e-mail.")
    .pipe(z.email({ error: "Podaj poprawny adres e-mail." })),
  password: z
    .string({ error: "Podaj hasło." })
    .min(1, "Podaj hasło.")
    // Bounds the work a single request can cause (hashing); real passwords are far shorter.
    .max(1024, "Hasło jest za długie."),
});

export type SignInInput = z.infer<typeof signInInputSchema>;

export type SignInErrorCode =
  "auth.invalid_input" | "auth.invalid_credentials" | "auth.throttled" | "auth.unavailable";

export type SignInFieldErrors = Partial<Record<keyof SignInInput, string[]>>;

/** What `signInAction` returns to the form. Success never returns: it redirects to `/me`. */
export type SignInState =
  | { status: "idle" }
  | {
      status: "error";
      error: SignInErrorCode;
      /** Only for `auth.invalid_input`. */
      fieldErrors?: SignInFieldErrors;
      /** The email as typed, so the form can keep it. The password is never returned. */
      email: string;
    };

export const initialSignInState: SignInState = { status: "idle" };

/** Form-level messages (sign-in spec, UI/UX). Field errors carry their own text. */
export const signInErrorMessages: Record<Exclude<SignInErrorCode, "auth.invalid_input">, string> = {
  "auth.invalid_credentials": "Nieprawidłowy e-mail lub hasło.",
  "auth.throttled": "Zbyt wiele prób logowania. Spróbuj ponownie za chwilę.",
  "auth.unavailable": "Logowanie jest chwilowo niedostępne.",
};
