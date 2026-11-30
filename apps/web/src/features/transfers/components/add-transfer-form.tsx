"use client";

import Link from "next/link";
import { useActionState, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { FormError } from "@/components/ui/form-error";
import { Input } from "@/components/ui/input";
import type { ActionResult } from "@/server/action-wrappers";
import { createTransferAction, createTransferAndSettleAction } from "../actions";
import { transferActionErrorMessage } from "../messages";
import type { TransferField } from "../schemas";

export type AddTransferState = ActionResult<never> | null;
export type AddTransferValues = Record<TransferField, string>;

const EMPTY_VALUES: AddTransferValues = { transferDate: "", amount: "", sender: "", title: "" };

/**
 * The add form (add-transfer spec, section 5). With `noValidate`, every check and every
 * message comes from the server in Polish. The fields are controlled, so a refusal keeps
 * what the Operator typed. A successful save redirects to the register, so the form has no
 * success state. Streamed errors and page content require JavaScript; without it, a
 * native POST still saves and redirects (M6). „Zapisz i rozlicz” posts the same fields to
 * `createTransferAndSettleAction`, which opens the settle screen (settle-transfer spec, D12).
 */
export function AddTransferForm({
  maxDate,
  currencySymbol,
}: {
  /** Today in Europe/Warsaw, for the date picker. The server enforces the rule. */
  maxDate: string;
  currencySymbol: string;
}) {
  const [saveState, saveAction, savePending] = useActionState<AddTransferState, FormData>(
    createTransferAction,
    null,
  );
  const [settleState, settleAction, settlePending] = useActionState<AddTransferState, FormData>(
    createTransferAndSettleAction,
    null,
  );
  // The result shown is the one of the button pressed last.
  const [lastSubmit, setLastSubmit] = useState<"save" | "settle">("save");
  const [values, setValues] = useState(EMPTY_VALUES);

  return (
    <AddTransferFormView
      action={saveAction}
      settleAction={settleAction}
      onSubmitWith={setLastSubmit}
      state={lastSubmit === "settle" ? settleState : saveState}
      // P15: both buttons wait while either save runs.
      pending={savePending || settlePending}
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
  if ("error" in state) return transferActionErrorMessage(state.error);
  return state.formErrors.length > 0 ? state.formErrors.join(" ") : null;
}

export interface AddTransferFormViewProps {
  action: (formData: FormData) => void;
  /** „Zapisz i rozlicz”: the same fields, saved and then settled (D12). Absent: no button. */
  settleAction?: (formData: FormData) => void;
  /** Which button submitted, so the form shows that call's result. */
  onSubmitWith?: (button: "save" | "settle") => void;
  state: AddTransferState;
  pending: boolean;
  values: AddTransferValues;
  onValueChange: (field: TransferField, value: string) => void;
  maxDate: string;
  currencySymbol: string;
  /** Posted unchanged with the fields, for example a correction's `transferId` and `version`. */
  hiddenFields?: Readonly<Record<string, string>>;
  /** „Zapisz przelew” by default. */
  submitLabel?: string;
  /** The submit button's text while saving; the submit label by default. */
  pendingLabel?: string;
  /** The form-level message for a state; `formMessage` by default. */
  messageOf?: (state: AddTransferState) => string | null;
  /** Shown under the form-level message, for example a link the error refers to. */
  errorLinks?: ReactNode;
  /** Shown after the buttons. */
  extraLinks?: ReactNode;
  /** The form-level message's id; `add-transfer-error` by default. */
  errorId?: string;
}

/**
 * The form's markup for a given state. Separate from the hooks so it can be rendered in tests.
 * The add form and the correction share it (edit-transfer spec, section 5).
 */
export function AddTransferFormView({
  action,
  settleAction,
  onSubmitWith,
  state,
  pending,
  values,
  onValueChange,
  maxDate,
  currencySymbol,
  hiddenFields = {},
  submitLabel = "Zapisz przelew",
  pendingLabel = submitLabel,
  messageOf = formMessage,
  errorLinks,
  extraLinks,
  errorId = "add-transfer-error",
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
    <form
      action={action}
      noValidate
      className="flex w-full max-w-xl flex-col gap-6 rounded-xl border bg-card p-4 sm:p-6"
    >
      {Object.entries(hiddenFields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <div className="flex flex-col gap-2">
        <FormError id={errorId} message={messageOf(state)} />
        {errorLinks}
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
      <div className="flex flex-wrap gap-3">
        <Button type="submit" size="lg" disabled={pending} onClick={() => onSubmitWith?.("save")}>
          {pending ? pendingLabel : submitLabel}
        </Button>
        {settleAction ? (
          <Button
            type="submit"
            size="lg"
            variant="outline"
            formAction={settleAction}
            disabled={pending}
            onClick={() => onSubmitWith?.("settle")}
          >
            Zapisz i rozlicz
          </Button>
        ) : null}
      </div>
      {extraLinks}
    </form>
  );
}
