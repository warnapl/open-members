"use client";

import Link from "next/link";
import { useActionState, useMemo, useReducer, useRef, useState, type RefObject } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { FormError } from "@/components/ui/form-error";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { currencySymbol } from "@/features/money/format";
import { TRANSFERS_PATH, transferSavedHref } from "@/features/transfers/routes";
import type { ActionResult } from "@/server/action-wrappers";
import { settleTransferAction } from "../actions";
import { settlementActionErrorMessage, type SettlementRowField } from "../messages";
import {
  editedRowKeys,
  heldYears,
  INITIAL_SETTLE_FORM_STATE,
  memberSummary,
  rowNote,
  serializeRows,
  settleFormContext,
  settleFormReducer,
  submittedRows,
  totalsText,
  yearOptions,
  type FormRow,
  type MemberBlock,
  type SettleFormContext,
  type SettleFormData,
  type SettleFormEvent,
  type SettleFormState,
} from "./settle-form-state";

export type SettleTransferState = ActionResult<never> | null;

/** Row errors by row key: the server keys them by position, the form by row. */
export type RowErrors = Record<number, Partial<Record<SettlementRowField, string[]>>>;

const ROW_ERROR_KEY = /^allocations\.(\d+)\.(member|year|amount)$/;

/** Maps `allocations.<i>.<field>` errors onto the rows that were submitted, in order. */
export function rowErrorsOf(
  state: SettleTransferState,
  submittedKeys: readonly number[],
): RowErrors {
  const errors: RowErrors = {};
  if (!state || state.ok || !("fieldErrors" in state)) return errors;
  for (const [name, messages] of Object.entries(state.fieldErrors)) {
    const match = ROW_ERROR_KEY.exec(name);
    const key = match ? submittedKeys[Number(match[1])] : undefined;
    if (!match || key === undefined || !messages) continue;
    (errors[key] ??= {})[match[2] as SettlementRowField] = messages;
  }
  return errors;
}

/** Row errors without those of rows edited since the submit: they may no longer apply. */
export function currentRowErrors(errors: RowErrors, edited: ReadonlySet<number>): RowErrors {
  return Object.fromEntries(
    Object.entries(errors).filter(([key]) => !edited.has(Number(key))),
  ) as RowErrors;
}

/** The message above the buttons for a refused or failed call, or null. */
export function settleFormMessage(state: SettleTransferState): string | null {
  if (!state || state.ok) return null;
  if ("error" in state) return settlementActionErrorMessage(state.error);
  return state.formErrors.length > 0 ? state.formErrors.join(" ") : null;
}

/**
 * The settle form (settle-transfer spec, section 5). With `noValidate`, the server decides
 * and every message is Polish. The rows are kept on a refusal (P08); an edit hides a stale
 * form-level message (prototype fix 2). Adding Members and rows needs JavaScript; a native
 * POST with valid fields still settles and redirects (M5).
 */
export function SettleTransferForm({ data, from }: { data: SettleFormData; from: "new" | null }) {
  const [serverState, formAction, pending] = useActionState<SettleTransferState, FormData>(
    settleTransferAction,
    null,
  );
  const context = useMemo(() => settleFormContext(data), [data]);
  const reducer = useMemo(() => settleFormReducer(context), [context]);
  const [state, dispatch] = useReducer(reducer, INITIAL_SETTLE_FORM_STATE);
  const [dismissed, setDismissed] = useState<SettleTransferState>(null);
  const [submittedKeys, setSubmittedKeys] = useState<number[]>([]);
  const [editedKeys, setEditedKeys] = useState<ReadonlySet<number>>(new Set());
  const pickerRef = useRef<HTMLSelectElement>(null);

  function onEvent(event: SettleFormEvent) {
    // Only an edit makes a server message stale (prototype fix 2): leaving a field or using
    // the picker changes nothing that was submitted.
    const edited = editedRowKeys(state, reducer(state, event));
    dispatch(event);
    if (edited.length > 0) {
      if (serverState !== dismissed) setDismissed(serverState);
      setEditedKeys((current) => new Set([...current, ...edited]));
    }
    if (event.type === "addMember") pickerRef.current?.focus();
  }

  return (
    <SettleTransferFormView
      action={formAction}
      context={context}
      state={state}
      serverState={serverState === dismissed ? null : serverState}
      rowErrors={currentRowErrors(rowErrorsOf(serverState, submittedKeys), editedKeys)}
      pending={pending}
      from={from}
      onEvent={onEvent}
      onSubmit={() => {
        setSubmittedKeys(submittedRows(state).map((row) => row.key));
        setEditedKeys(new Set());
      }}
      pickerRef={pickerRef}
    />
  );
}

export interface SettleTransferFormViewProps {
  action: (formData: FormData) => void;
  context: SettleFormContext;
  state: SettleFormState;
  /** The last result, or null once an edit made it stale. */
  serverState: SettleTransferState;
  rowErrors: RowErrors;
  pending: boolean;
  from: "new" | null;
  onEvent: (event: SettleFormEvent) => void;
  onSubmit: () => void;
  pickerRef?: RefObject<HTMLSelectElement | null>;
}

/** The form's markup for a given state. Separate from the hooks so it renders in tests. */
export function SettleTransferFormView({
  action,
  context,
  state,
  serverState,
  rowErrors,
  pending,
  from,
  onEvent,
  onSubmit,
  pickerRef,
}: SettleTransferFormViewProps) {
  const { transfer, members } = context.data;
  const added = new Set(state.blocks.map((block) => block.memberId));
  const errorCode =
    serverState && !serverState.ok && "error" in serverState ? serverState.error : null;
  const later = from === "new" ? transferSavedHref(transfer.id) : TRANSFERS_PATH;

  return (
    <form
      action={action}
      onSubmit={onSubmit}
      noValidate
      className="flex w-full max-w-2xl flex-col gap-6 rounded-xl border bg-card p-4 sm:p-6"
    >
      <input type="hidden" name="transferId" value={transfer.id} />
      <input type="hidden" name="version" value={String(transfer.version)} />
      <input type="hidden" name="allocations" value={serializeRows(state)} />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <Field data-invalid={state.pickerError ? true : undefined}>
          <FieldLabel htmlFor="settle-member">Członek</FieldLabel>
          <NativeSelect
            id="settle-member"
            ref={pickerRef}
            value={state.picked}
            onChange={(event) => onEvent({ type: "pick", memberId: event.target.value })}
            aria-invalid={state.pickerError ? true : undefined}
            aria-describedby={state.pickerError ? "settle-member-error" : undefined}
          >
            <option value="">Wybierz członka</option>
            {members.map((member) => (
              <option key={member.id} value={member.id} disabled={added.has(member.id)}>
                {added.has(member.id) ? `${member.label} – już dodany` : member.label}
              </option>
            ))}
          </NativeSelect>
          <FieldError
            id="settle-member-error"
            errors={state.pickerError ? [state.pickerError] : undefined}
          />
        </Field>
        <Button
          type="button"
          variant="outline"
          className="sm:mt-7"
          onClick={() => onEvent({ type: "addMember" })}
        >
          Dodaj członka
        </Button>
      </div>

      {state.blocks.map((block) => (
        <MemberBlockView
          key={block.key}
          context={context}
          block={block}
          added={added}
          rowErrors={rowErrors}
          onEvent={onEvent}
        />
      ))}

      <p role="status" className="text-sm">
        {state.announcement}
      </p>
      <p className="rounded-lg bg-muted p-4 font-semibold tabular-nums">
        {totalsText(context, state)}
      </p>

      <div className="flex flex-col gap-2">
        <FormError id="settle-error" message={settleFormMessage(serverState)} />
        {errorCode === "settlement.already_settled" ? (
          <p>
            <Link href={TRANSFERS_PATH} className="font-medium underline underline-offset-4">
              Wróć do rejestru
            </Link>
          </p>
        ) : null}
        {errorCode === "auth.unauthenticated" ? (
          <p>
            <Link href="/sign-in" className="font-medium underline underline-offset-4">
              Zaloguj się
            </Link>
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-3">
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Zapisywanie…" : "Zapisz rozliczenie"}
        </Button>
        <Link href={later} className={buttonVariants({ variant: "outline", size: "lg" })}>
          Rozlicz później
        </Link>
      </div>
    </form>
  );
}

function MemberBlockView({
  context,
  block,
  added,
  rowErrors,
  onEvent,
}: {
  context: SettleFormContext;
  block: MemberBlock;
  /** The Members that have a block, this one included. */
  added: ReadonlySet<string>;
  rowErrors: RowErrors;
  onEvent: (event: SettleFormEvent) => void;
}) {
  const summary = memberSummary(context, block.memberId);
  const label = summary?.label ?? "";
  return (
    <fieldset className="flex flex-col gap-4 rounded-2xl border p-4">
      <legend className="px-1 font-semibold">{label}</legend>
      <Field>
        <FieldLabel htmlFor={`block-${block.key}-member`}>Zmień członka</FieldLabel>
        <NativeSelect
          id={`block-${block.key}-member`}
          value={block.memberId}
          onChange={(event) =>
            onEvent({ type: "changeMember", memberId: block.memberId, to: event.target.value })
          }
        >
          {context.data.members.map((member) => {
            const taken = member.id !== block.memberId && added.has(member.id);
            return (
              <option key={member.id} value={member.id} disabled={taken}>
                {taken ? `${member.label} – już dodany` : member.label}
              </option>
            );
          })}
        </NativeSelect>
      </Field>
      <div className="text-sm">
        <p>Składki należne od: {summary?.duesStart}</p>
        <p>Składka opłacona do: {summary?.paidThrough}</p>
      </div>
      {block.rows.map((row, index) => (
        <RowView
          key={row.key}
          context={context}
          block={block}
          row={row}
          position={index + 1}
          memberLabel={label}
          errors={rowErrors[row.key] ?? {}}
          onEvent={onEvent}
        />
      ))}
      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onEvent({ type: "addRow", memberId: block.memberId })}
        >
          Dodaj rok
          <span className="sr-only"> dla: {label}</span>
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onEvent({ type: "removeMember", memberId: block.memberId })}
        >
          Usuń członka
          <span className="sr-only">: {label}</span>
        </Button>
      </div>
    </fieldset>
  );
}

function RowView({
  context,
  block,
  row,
  position,
  memberLabel,
  errors,
  onEvent,
}: {
  context: SettleFormContext;
  block: MemberBlock;
  row: FormRow;
  position: number;
  memberLabel: string;
  errors: Partial<Record<SettlementRowField, string[]>>;
  onEvent: (event: SettleFormEvent) => void;
}) {
  const id = `row-${row.key}`;
  const note = rowNote(context, block, row);
  const memberId = block.memberId;
  const options = yearOptions(context, memberId, heldYears(block, row));
  const invalid = (field: SettlementRowField) => (errors[field]?.length ?? 0) > 0;
  const describedBy = (field: SettlementRowField, extra: (string | null)[] = []) =>
    [...extra, invalid(field) ? `${id}-${field}-error` : null].filter(Boolean).join(" ") ||
    undefined;
  // A Member error belongs to the whole row: it is announced with the year.
  const yearDescribedBy = describedBy("year", [invalid("member") ? `${id}-member-error` : null]);

  return (
    <div
      role="group"
      aria-label={`${memberLabel}, wiersz ${position}`}
      className="flex flex-col gap-2 border-t pt-4"
    >
      <FieldError id={`${id}-member-error`} errors={errors.member} />
      <div className="grid gap-3 sm:grid-cols-[1fr_10rem_auto] sm:items-start">
        <Field data-invalid={invalid("year") || undefined}>
          <FieldLabel htmlFor={`${id}-year`}>Rok</FieldLabel>
          <NativeSelect
            id={`${id}-year`}
            value={row.year}
            onChange={(event) =>
              onEvent({ type: "setYear", memberId, key: row.key, year: event.target.value })
            }
            aria-invalid={invalid("year") || invalid("member") || undefined}
            aria-describedby={yearDescribedBy}
          >
            <option value="">Wybierz rok</option>
            {options.map((option) => (
              <option key={option.value} value={option.value} disabled={option.disabled}>
                {option.label}
              </option>
            ))}
          </NativeSelect>
          <FieldError id={`${id}-year-error`} errors={errors.year} />
        </Field>
        <Field data-invalid={invalid("amount") || undefined}>
          <FieldLabel htmlFor={`${id}-amount`}>
            Kwota ({currencySymbol(context.currency)})
          </FieldLabel>
          <Input
            id={`${id}-amount`}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={row.amount}
            onChange={(event) =>
              onEvent({ type: "setAmount", memberId, key: row.key, amount: event.target.value })
            }
            onBlur={() => onEvent({ type: "commitAmount", memberId, key: row.key })}
            aria-invalid={invalid("amount") || undefined}
            aria-describedby={describedBy("amount", [note ? `${id}-note` : null])}
          />
          <FieldError id={`${id}-amount-error`} errors={errors.amount} />
        </Field>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="sm:mt-7"
          onClick={() => onEvent({ type: "removeRow", memberId, key: row.key })}
        >
          Usuń
          <span className="sr-only">
            {" "}
            wiersz {position}: {memberLabel}
          </span>
        </Button>
      </div>
      {note ? (
        <p id={`${id}-note`} className="text-sm text-muted-foreground">
          {note}
        </p>
      ) : null}
    </div>
  );
}
