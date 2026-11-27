"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { formatAmountForInput } from "@/features/money/format";
import { correctTransferAction } from "../actions";
import { transferFormMessage } from "../messages";
import type { TransferForEdit } from "../queries";
import { transferDeleteHref, TRANSFERS_PATH } from "../routes";
import {
  AddTransferFormView,
  type AddTransferState,
  type AddTransferValues,
} from "./add-transfer-form";

const linkClass = "font-medium underline underline-offset-4";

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
      messageOf={transferFormMessage}
      errorId="correct-transfer-error"
      errorLinks={<CorrectionErrorLinks code={errorCode} transferId={transfer.id} />}
      extraLinks={links}
    />
  );
}

/**
 * The link a refusal points to (edit-transfer spec, section 4): the register for a missing
 * Transfer, the deletion page for one settled meanwhile. The form view adds „Zaloguj się”
 * for an ended session itself.
 */
export function CorrectionErrorLinks({
  code,
  transferId,
}: {
  code: string | null;
  transferId: string;
}) {
  if (code === "transfer.not_found") {
    return (
      <p>
        <Link href={TRANSFERS_PATH} className={linkClass}>
          Wróć do rejestru
        </Link>
      </p>
    );
  }
  if (code === "transfer.settled") {
    return (
      <p>
        <Link href={transferDeleteHref(transferId)} className={linkClass}>
          Usuń przelew
        </Link>
      </p>
    );
  }
  return null;
}
