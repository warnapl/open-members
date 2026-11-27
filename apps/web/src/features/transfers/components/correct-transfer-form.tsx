"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { UNREADABLE_FORM_MESSAGE } from "@/features/forms/form-input";
import { formatAmountForInput } from "@/features/money/format";
import { correctTransferAction } from "../actions";
import { transferActionErrorMessage } from "../messages";
import type { TransferForEdit } from "../queries";
import { TRANSFERS_PATH } from "../routes";
import { HIDDEN_FIELDS } from "../schemas";
import {
  AddTransferFormView,
  type AddTransferState,
  type AddTransferValues,
} from "./add-transfer-form";

const linkClass = "font-medium underline underline-offset-4";

/**
 * The form-level message of the correction: an action's error code, or one unreadable-form
 * message for missing or malformed hidden fields (edit-transfer spec, section 2). Errors of
 * the four editable fields stay next to their fields.
 */
export function correctionFormMessage(state: AddTransferState): string | null {
  if (!state || state.ok) return null;
  if ("error" in state) return transferActionErrorMessage(state.error);
  const hiddenFieldError = HIDDEN_FIELDS.some(
    (field) => (state.fieldErrors[field]?.length ?? 0) > 0,
  );
  if (hiddenFieldError) return UNREADABLE_FORM_MESSAGE;
  return state.formErrors.length > 0 ? state.formErrors.join(" ") : null;
}

/** The fields as the edit page fills them: the stored values, the amount without a symbol. */
export function correctionValues(transfer: TransferForEdit): AddTransferValues {
  return {
    transferDate: transfer.transferDate,
    amount: formatAmountForInput(transfer.amountMinor, transfer.currency),
    sender: transfer.sender,
    title: transfer.title,
  };
}

/**
 * „Popraw przelew” for an unsettled Transfer (edit-transfer spec, section 5): #15's form
 * filled with the stored values, posting the Transfer's id and the version it showed. A
 * successful save redirects to the register, so the form has no success state. Without
 * JavaScript a native POST still corrects and redirects (M5).
 */
export function CorrectTransferForm({
  transfer,
  maxDate,
  currencySymbol,
  links,
}: {
  transfer: TransferForEdit;
  /** Today in Europe/Warsaw, for the date picker. The server enforces the rule. */
  maxDate: string;
  /** The symbol of the Transfer's stored currency. */
  currencySymbol: string;
  /** „Usuń przelew” and „Wróć do rejestru”. */
  links: React.ReactNode;
}) {
  const [state, action, pending] = useActionState<AddTransferState, FormData>(
    correctTransferAction,
    null,
  );
  const [values, setValues] = useState(() => correctionValues(transfer));
  const errorCode = state && !state.ok && "error" in state ? state.error : null;

  return (
    <AddTransferFormView
      action={action}
      state={state}
      pending={pending}
      values={values}
      onValueChange={(field, value) => setValues((current) => ({ ...current, [field]: value }))}
      maxDate={maxDate}
      currencySymbol={currencySymbol}
      hiddenFields={{ transferId: transfer.id, version: String(transfer.version) }}
      submitLabel="Zapisz poprawkę"
      pendingLabel="Zapisywanie…"
      messageOf={correctionFormMessage}
      errorId="correct-transfer-error"
      errorLinks={<CorrectionErrorLinks code={errorCode} />}
      extraLinks={links}
    />
  );
}

/**
 * The link a refusal points to (edit-transfer spec, section 4). The form view adds
 * „Zaloguj się” for an ended session itself.
 */
export function CorrectionErrorLinks({ code }: { code: string | null }) {
  if (code !== "transfer.not_found") return null;
  return (
    <p>
      <Link href={TRANSFERS_PATH} className={linkClass}>
        Wróć do rejestru
      </Link>
    </p>
  );
}
