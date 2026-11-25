"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { FormError } from "@/components/ui/form-error";
import { Input } from "@/components/ui/input";
import { actionErrorMessage } from "@/features/forms/action-error-message";
import type { ActionResult } from "@/server/action-wrappers";
import { createTransferAction } from "../actions";
import type { TransferField } from "../schemas";

export type AddTransferState = ActionResult<never> | null;
export type AddTransferValues = Record<TransferField, string>;

export const TRANSFER_SAVE_FAILED_MESSAGE =
  "Nie udało się zapisać przelewu. Sprawdź w rejestrze, czy się nie zapisał, zanim spróbujesz ponownie.";

const EMPTY_VALUES: AddTransferValues = { transferDate: "", amount: "", sender: "", title: "" };

/**
 * The add form (add-transfer spec, section 5). With `noValidate`, every check and every
 * message comes from the server in Polish. The fields are controlled, so a refusal keeps
 * what the Operator typed. A successful save redirects to the register, so the form has no
 * success state. Streamed errors and page content require JavaScript; without it, a
 * native POST still saves and redirects (M6).
 */
export function AddTransferForm({
  maxDate,
  currencySymbol,
}: {
  /** Today in Europe/Warsaw, for the date picker. The server enforces the rule. */
  maxDate: string;
  currencySymbol: string;
}) {
  const [state, formAction, pending] = useActionState<AddTransferState, FormData>(
    createTransferAction,
    null,
  );
  const [values, setValues] = useState(EMPTY_VALUES);

  return (
    <AddTransferFormView
      action={formAction}
      state={state}
      pending={pending}
      values={values}
      onValueChange={(field, value) => setValues((current) => ({ ...current, [field]: value }))}
      maxDate={maxDate}
      currencySymbol={currencySymbol}
    />
  );
}

/** The form-level message for a refused or failed call, or null. */
export function formMessage(state: AddTransferState): string | null {
  if (!state || state.ok) return null;
  if ("error" in state) {
    return state.error === "transfer.save_failed"
      ? TRANSFER_SAVE_FAILED_MESSAGE
      : actionErrorMessage(state.error);
  }
  return state.formErrors.length > 0 ? state.formErrors.join(" ") : null;
}

export interface AddTransferFormViewProps {
  action: (formData: FormData) => void;
  state: AddTransferState;
  pending: boolean;
  values: AddTransferValues;
  onValueChange: (field: TransferField, value: string) => void;
  maxDate: string;
  currencySymbol: string;
}

/** The form's markup for a given state. Separate from the hooks so it can be rendered in tests. */
export function AddTransferFormView({
  action,
  state,
  pending,
  values,
  onValueChange,
  maxDate,
  currencySymbol,
}: AddTransferFormViewProps) {
  const fieldErrors: Partial<Record<string, string[]>> =
    state && !state.ok && "fieldErrors" in state ? state.fieldErrors : {};
  const signedOut =
    state !== null && !state.ok && "error" in state && state.error === "auth.unauthenticated";

  function inputProps(field: TransferField, hint?: boolean) {
    const invalid = (fieldErrors[field]?.length ?? 0) > 0;
    const describedBy = [hint ? `${field}-hint` : null, invalid ? `${field}-error` : null]
      .filter(Boolean)
      .join(" ");
    return {
      id: field,
      name: field,
      value: values[field],
      onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
        onValueChange(field, event.target.value),
      required: true,
      "aria-invalid": invalid || undefined,
      "aria-describedby": describedBy || undefined,
    };
  }

  function fieldProps(field: TransferField) {
    return { "data-invalid": (fieldErrors[field]?.length ?? 0) > 0 || undefined };
  }

  return (
    <form action={action} noValidate className="flex w-full max-w-md flex-col gap-6">
      <div className="flex flex-col gap-2">
        <FormError id="add-transfer-error" message={formMessage(state)} />
        {signedOut ? (
          <p>
            <Link href="/sign-in" className="font-medium underline underline-offset-4">
              Zaloguj się
            </Link>
          </p>
        ) : null}
      </div>
      <FieldGroup>
        <Field {...fieldProps("transferDate")}>
          <FieldLabel htmlFor="transferDate">Data przelewu</FieldLabel>
          <Input type="date" max={maxDate} {...inputProps("transferDate")} />
          <FieldError id="transferDate-error" errors={fieldErrors.transferDate} />
        </Field>
        <Field {...fieldProps("amount")}>
          <FieldLabel htmlFor="amount">Kwota ({currencySymbol})</FieldLabel>
          <Input type="text" inputMode="decimal" autoComplete="off" {...inputProps("amount")} />
          <FieldError id="amount-error" errors={fieldErrors.amount} />
        </Field>
        <Field {...fieldProps("sender")}>
          <FieldLabel htmlFor="sender">Nadawca</FieldLabel>
          <Input type="text" autoComplete="off" {...inputProps("sender", true)} />
          <FieldDescription id="sender-hint">
            Imię i nazwisko lub nazwa nadawcy, najwyżej 140 znaków.
          </FieldDescription>
          <FieldError id="sender-error" errors={fieldErrors.sender} />
        </Field>
        <Field {...fieldProps("title")}>
          <FieldLabel htmlFor="title">Tytuł</FieldLabel>
          <Input type="text" autoComplete="off" {...inputProps("title", true)} />
          <FieldDescription id="title-hint">Najwyżej 140 znaków.</FieldDescription>
          <FieldError id="title-error" errors={fieldErrors.title} />
        </Field>
      </FieldGroup>
      {/* The button row: #17 adds „Zapisz i rozlicz” here. */}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" size="lg" disabled={pending}>
          Zapisz przelew
        </Button>
      </div>
    </form>
  );
}
