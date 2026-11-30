"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { FormError } from "@/components/ui/form-error";
import type { ActionResult } from "@/server/action-wrappers";
import { deleteTransferAction } from "../actions";
import { transferFormMessage } from "../messages";
import { TRANSFERS_PATH } from "../routes";

export type DeleteTransferState = ActionResult<never> | null;

const linkClass = "font-medium underline underline-offset-4";

/**
 * The deletion's confirm button (edit-transfer spec, section 5). It posts the Transfer's id
 * and the version the page showed, so a Transfer settled or changed since is refused. A
 * successful deletion redirects to the register. Without JavaScript a native POST still
 * deletes and redirects (M5).
 */
export function DeleteTransferForm({
  transferId,
  version,
  settled,
}: {
  transferId: string;
  version: number;
  settled: boolean;
}) {
  const [state, action, pending] = useActionState<DeleteTransferState, FormData>(
    deleteTransferAction,
    null,
  );
  return (
    <DeleteTransferFormView
      action={action}
      state={state}
      pending={pending}
      transferId={transferId}
      version={version}
      settled={settled}
    />
  );
}

export interface DeleteTransferFormViewProps {
  action: (formData: FormData) => void;
  state: DeleteTransferState;
  pending: boolean;
  transferId: string;
  version: number;
  settled: boolean;
}

/** The form's markup for a given state. Separate from the hooks so it renders in tests. */
export function DeleteTransferFormView({
  action,
  state,
  pending,
  transferId,
  version,
  settled,
}: DeleteTransferFormViewProps) {
  const errorCode = state && !state.ok && "error" in state ? state.error : null;
  return (
    <form
      action={action}
      className="flex w-full max-w-2xl flex-col gap-6 rounded-xl border border-destructive/50 bg-card p-4 sm:p-6"
    >
      <input type="hidden" name="transferId" value={transferId} />
      <input type="hidden" name="version" value={String(version)} />
      <div className="flex flex-col gap-2">
        {/* The same messages as the correction: one per code, the hidden fields as one. */}
        <FormError id="delete-transfer-error" message={transferFormMessage(state)} />
        {errorCode === "transfer.not_found" ? (
          <p>
            <Link href={TRANSFERS_PATH} className={linkClass}>
              Wróć do rejestru
            </Link>
          </p>
        ) : null}
        {errorCode === "auth.unauthenticated" ? (
          <p>
            <Link href="/sign-in" className={linkClass}>
              Zaloguj się
            </Link>
          </p>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" size="lg" variant="destructive" disabled={pending}>
          {pending ? "Usuwanie…" : settled ? "Usuń przelew i jego przypisania" : "Usuń przelew"}
        </Button>
        <Link href={TRANSFERS_PATH} className={buttonVariants({ variant: "outline", size: "lg" })}>
          Anuluj
        </Link>
      </div>
    </form>
  );
}
