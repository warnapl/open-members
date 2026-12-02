"use client";

import type { CurrencyCode } from "@open-members/core";
import Link from "next/link";
import { useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { FormError } from "@/components/ui/form-error";
import { Input } from "@/components/ui/input";
import { formatCalendarDate } from "@/features/dates/format";
import { formatMoney } from "@/features/money/format";
import type { ActionResult } from "@/server/action-wrappers";
import { importTransfersAction, previewTransferImportAction } from "../import/actions";
import { fileChoiceError } from "../import/file-choice";
import { leftOutSummary } from "../import/left-out-summary";
import { transferImportErrorMessage } from "../import/messages";
import type { ImportPreview, ImportPreviewRow } from "../import/preview";
import {
  emptySelectionMessage,
  importRowsField,
  selectionState,
  selectionSummary,
  toggleAll,
  toggleRow,
  type Selection,
} from "../import/selection";
import { TRANSFERS_PATH } from "../routes";

export type PreviewState = ActionResult<ImportPreview> | null;
export type ImportState = ActionResult<never> | null;

const linkClass = "font-medium underline underline-offset-4";
export const DUPLICATE_HINT = "Możliwy duplikat: taki przelew jest już w rejestrze.";

/**
 * The bank CSV import (import-csv spec, section 6): step 1 chooses the file, the preview
 * ticks the rows to import. The preview has no URL of its own, so its personal data lives
 * only in this page's memory; leaving the page drops it. Nothing is saved until „Importuj
 * zaznaczone”, which ends in a redirect to the register.
 */
export function TransferImport() {
  const [previewState, previewAction, previewPending] = useActionState<PreviewState, FormData>(
    previewTransferImportAction,
    null,
  );
  // The preview the Operator dropped with „Wybierz inny plik”, so step 1 shows again.
  const [dropped, setDropped] = useState<PreviewState>(null);
  // A new key per loaded file, so the selection starts empty for each preview (D32).
  const [attempt, setAttempt] = useState(0);
  const [fileName, setFileName] = useState("");
  const [clientError, setClientError] = useState<string | null>(null);

  const preview = previewState?.ok && previewState !== dropped ? previewState.data : null;

  function onFileSubmit(event: FormEvent<HTMLFormElement>) {
    const file = new FormData(event.currentTarget).get("file");
    // No file, or one over the limit: the message, and no request.
    const error = fileChoiceError(file);
    if (error) {
      event.preventDefault();
      setClientError(error);
      return;
    }
    setClientError(null);
    setFileName(file instanceof File ? file.name : "");
    setAttempt((current) => current + 1);
  }

  if (preview) {
    return (
      <ImportSelection
        key={attempt}
        preview={preview}
        fileName={fileName}
        onChooseAnother={() => setDropped(previewState)}
      />
    );
  }
  return (
    <ImportFileFormView
      action={previewAction}
      onSubmit={onFileSubmit}
      state={previewState === dropped ? null : previewState}
      clientError={clientError}
      pending={previewPending}
    />
  );
}

export interface ImportFileFormViewProps {
  action: (formData: FormData) => void;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
  state: PreviewState;
  /** The size message from the client's check, shown like the server's. */
  clientError?: string | null;
  pending: boolean;
}

/** Step 1: what the import reads, and the file field. Separate so it renders in tests. */
export function ImportFileFormView({
  action,
  onSubmit,
  state,
  clientError = null,
  pending,
}: ImportFileFormViewProps) {
  const fileErrors = clientError
    ? [clientError]
    : state && !state.ok && "fieldErrors" in state
      ? state.fieldErrors.file
      : undefined;
  const formMessage =
    state && !state.ok
      ? "error" in state
        ? transferImportErrorMessage(state.error)
        : state.formErrors.join(" ") || null
      : null;
  const signedOut =
    state && !state.ok && "error" in state && state.error === "auth.unauthenticated";
  const invalid = (fileErrors?.length ?? 0) > 0;

  return (
    <form
      action={action}
      onSubmit={onSubmit}
      noValidate
      className="flex w-full max-w-2xl flex-col gap-6 rounded-xl border bg-card p-4 sm:p-6"
    >
      <div className="flex flex-col gap-2 text-sm">
        <p>
          Import odczytuje kolumny: Data księgowania, Kwota, Waluta, Dane kontrahenta i Tytuł
          operacji. Z kolumny Dane kontrahenta zapisujemy tylko nazwę nadawcy, nigdy adres.
        </p>
        <p>Zaimportowane przelewy będą nierozliczone. Rozliczysz je w rejestrze.</p>
      </div>
      <div className="flex flex-col gap-2">
        <FormError id="import-file-form-error" message={formMessage} />
        {signedOut ? <SignInLink /> : null}
      </div>
      <Field data-invalid={invalid || undefined}>
        <FieldLabel htmlFor="import-file">Plik CSV z banku</FieldLabel>
        <Input
          id="import-file"
          name="file"
          type="file"
          accept=".csv,text/csv"
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? "import-file-error" : undefined}
        />
        <FieldError id="import-file-error" errors={fileErrors} />
      </Field>
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Wczytywanie pliku…" : "Wczytaj plik"}
        </Button>
        <Link href={TRANSFERS_PATH} className={linkClass}>
          Anuluj
        </Link>
      </div>
    </form>
  );
}

/** The preview with its own selection, which starts empty (D32). */
function ImportSelection({
  preview,
  fileName,
  onChooseAnother,
}: {
  preview: ImportPreview;
  fileName: string;
  onChooseAnother: () => void;
}) {
  const [importState, importAction, importPending] = useActionState<ImportState, FormData>(
    importTransfersAction,
    null,
  );
  const [selected, setSelected] = useState<Selection>(new Set());
  const [emptyMessage, setEmptyMessage] = useState<string | null>(null);
  const errorRef = useRef<HTMLDivElement>(null);

  // A refused import keeps the preview and the ticks, and moves focus to its message.
  useEffect(() => {
    if (importState && !importState.ok) errorRef.current?.focus();
  }, [importState]);

  return (
    <ImportPreviewView
      preview={preview}
      fileName={fileName}
      selected={selected}
      onToggleAll={() => {
        setSelected((current) => toggleAll(preview.rows, current));
        setEmptyMessage(null);
      }}
      onToggleRow={(line) => {
        setSelected((current) => toggleRow(current, line));
        setEmptyMessage(null);
      }}
      action={importAction}
      onSubmit={(event) => {
        // Nothing ticked: the message, and no request.
        const message = emptySelectionMessage(preview.rows, selected);
        if (message) {
          event.preventDefault();
          setEmptyMessage(message);
          errorRef.current?.focus();
        }
      }}
      state={importState}
      emptyMessage={emptyMessage}
      pending={importPending}
      onChooseAnother={onChooseAnother}
      errorRef={errorRef}
    />
  );
}

export interface ImportPreviewViewProps {
  preview: ImportPreview;
  fileName: string;
  selected: Selection;
  onToggleAll: () => void;
  onToggleRow: (line: number) => void;
  action: (formData: FormData) => void;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
  state: ImportState;
  /** „Zaznacz co najmniej jeden przelew do importu.” after pressing import with none ticked. */
  emptyMessage?: string | null;
  pending: boolean;
  onChooseAnother: () => void;
  errorRef?: React.Ref<HTMLDivElement>;
}

/** The preview's markup for a given selection. Separate from the hooks so it renders in tests. */
export function ImportPreviewView({
  preview,
  fileName,
  selected,
  onToggleAll,
  onToggleRow,
  action,
  onSubmit,
  state,
  emptyMessage = null,
  pending,
  onChooseAnother,
  errorRef,
}: ImportPreviewViewProps) {
  const { rows, currency } = preview;
  const summary = leftOutSummary(preview.leftOut, currency);
  const message =
    emptyMessage ??
    (state && !state.ok
      ? "error" in state
        ? transferImportErrorMessage(state.error)
        : state.formErrors.join(" ") || null
      : null);
  const signedOut =
    state && !state.ok && "error" in state && state.error === "auth.unauthenticated";
  const tickedCount = rows.filter((row) => selected.has(row.line)).length;

  const header = (
    <div className="flex flex-col gap-2 text-sm">
      {fileName ? (
        <p>
          Plik: <span className="font-semibold break-all">{fileName}</span>
        </p>
      ) : null}
      <p className="font-semibold">
        Operacji w pliku: {preview.operationCount}. Do wyboru: {rows.length}.
      </p>
      {summary ? <p>{summary}</p> : null}
    </div>
  );
  const chooseAnother = (
    <Button type="button" variant="outline" size="lg" onClick={onChooseAnother}>
      Wybierz inny plik
    </Button>
  );
  const cancel = (
    <Link href={TRANSFERS_PATH} className={linkClass}>
      Anuluj
    </Link>
  );

  if (rows.length === 0) {
    return (
      <div className="flex w-full flex-col items-start gap-4">
        {header}
        <p>Żadnej operacji z tego pliku nie można zaimportować.</p>
        <div className="flex flex-wrap items-center gap-4">
          {chooseAnother}
          {cancel}
        </div>
      </div>
    );
  }

  const all = selectionState(rows, selected);
  return (
    <form
      action={action}
      onSubmit={onSubmit}
      noValidate
      className="flex w-full flex-col items-start gap-4"
    >
      <input type="hidden" name="rows" value={importRowsField(rows, selected)} />
      {header}
      {/* `relative` keeps the visually hidden labels inside the scroll box at 360 px. */}
      <div
        role="region"
        aria-label="Podgląd importu"
        tabIndex={0}
        className="relative w-full overflow-x-auto rounded-xl border bg-card"
      >
        <table className="w-full min-w-[42rem] text-sm">
          <thead className="bg-muted text-left">
            <tr>
              {/* „Zaznacz wszystkie” heads the checkbox column (owner, PR #65; the spec placed
                  it above the table). Its name keeps the count for screen readers. */}
              <th scope="col" className="px-3 py-2 font-semibold">
                <label className="flex">
                  <input
                    type="checkbox"
                    className="size-4 accent-primary"
                    checked={all === "all"}
                    data-selection={all}
                    ref={(element) => {
                      if (element) element.indeterminate = all === "some";
                    }}
                    onChange={onToggleAll}
                  />
                  <span className="sr-only">Zaznacz wszystkie ({rows.length})</span>
                </label>
              </th>
              <th scope="col" className="px-3 py-2 font-semibold">
                Data
              </th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">
                Kwota
              </th>
              <th scope="col" className="px-3 py-2 font-semibold">
                Nadawca
              </th>
              <th scope="col" className="px-3 py-2 font-semibold">
                Tytuł
              </th>
              <th scope="col" className="px-3 py-2 font-semibold">
                Uwagi
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <ImportPreviewRowView
                key={row.line}
                row={row}
                currency={currency}
                checked={selected.has(row.line)}
                onToggle={() => onToggleRow(row.line)}
              />
            ))}
          </tbody>
        </table>
      </div>
      <p role="status" className="text-sm">
        {selectionSummary(rows, selected, currency)}
      </p>
      <div className="flex w-full flex-col gap-2">
        <FormError id="import-form-error" ref={errorRef} tabIndex={-1} message={message} />
        {signedOut ? <SignInLink /> : null}
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Importowanie…" : `Importuj zaznaczone (${tickedCount})`}
        </Button>
        {chooseAnother}
        {cancel}
      </div>
    </form>
  );
}

function ImportPreviewRowView({
  row,
  currency,
  checked,
  onToggle,
}: {
  row: ImportPreviewRow;
  currency: CurrencyCode;
  checked: boolean;
  onToggle: () => void;
}) {
  const id = `import-row-${row.line}`;
  const hintId = `${id}-hint`;
  return (
    <tr className="border-t">
      <td className="px-3 py-2 align-top">
        <input
          id={id}
          type="checkbox"
          className="size-4 accent-primary"
          checked={checked}
          onChange={onToggle}
          aria-describedby={row.possibleDuplicate ? hintId : undefined}
        />
        <label htmlFor={id} className="sr-only">
          Importuj operację z wiersza {row.line}
        </label>
      </td>
      <td className="px-3 py-2 align-top whitespace-nowrap">
        {formatCalendarDate(row.transferDate)}
      </td>
      <td className="px-3 py-2 text-right align-top whitespace-nowrap tabular-nums">
        {formatMoney(row.amountMinor, currency)}
      </td>
      <td className="px-3 py-2 align-top break-words">{row.sender}</td>
      <td className="px-3 py-2 align-top break-words">{row.title}</td>
      <td className="px-3 py-2 align-top">
        {row.possibleDuplicate ? (
          <span id={hintId} className="text-attention">
            {DUPLICATE_HINT}
          </span>
        ) : null}
      </td>
    </tr>
  );
}

function SignInLink() {
  return (
    <p>
      <Link href="/sign-in" className={linkClass}>
        Zaloguj się
      </Link>
    </p>
  );
}
