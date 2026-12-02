"use client";

import { cn } from "cn";
import Link from "next/link";
import {
  useActionState,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { FormError } from "@/components/ui/form-error";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { currencySymbol } from "@/features/money/format";
import { settleQueueHref, TRANSFERS_PATH, transferSavedHref } from "@/features/transfers/routes";
import type { ActionResult } from "@/server/action-wrappers";
import { settleTransferAction } from "../actions";
import {
  settlementActionErrorMessage,
  SUGGESTION_MESSAGES,
  suggestionReasonText,
  type SettlementRowField,
} from "../messages";
import type { SettleSuggestion, SettleSuggestionCandidate } from "../queries";
import { MemberSearch } from "./member-search";
import {
  editedRowKeys,
  heldYears,
  initialSettleFormState,
  memberSummary,
  rowNote,
  serializeRows,
  settleFormContext,
  settleFormReducer,
  submittedRows,
  suggestionReasons,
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

/** The parts of a keydown that decide whether Enter would submit the form implicitly. */
export interface EnterKeyEvent {
  key: string;
  isComposing: boolean;
  target: { tagName?: string; type?: string } | null;
}

/** Input types whose Enter does not submit a form on its own: buttons and toggles. */
const NO_IMPLICIT_SUBMIT = new Set(["submit", "button", "image", "reset", "checkbox", "radio"]);

/**
 * Whether the form must swallow this keydown (#87): Enter in a text field (the Member search,
 * „Zmień członka” or an amount) would submit the form implicitly, and only a save button saves.
 * Enter that confirms an input method's composition is left alone.
 */
export function blocksImplicitSubmit({ key, isComposing, target }: EnterKeyEvent): boolean {
  if (key !== "Enter" || isComposing || target?.tagName !== "INPUT") return false;
  return !NO_IMPLICIT_SUBMIT.has((target.type ?? "text").toLowerCase());
}

function onFormKeyDown(event: KeyboardEvent<HTMLFormElement>) {
  const target = event.target as { tagName?: string; type?: string } | null;
  if (
    blocksImplicitSubmit({ key: event.key, isComposing: event.nativeEvent.isComposing, target })
  ) {
    event.preventDefault();
  }
}

/** Codes after which this Transfer cannot be settled here: the run moves on instead (#87). */
const MOVE_ON_CODES = new Set(["settlement.already_settled", "transfer.not_found"]);

/**
 * The settle form (settle-transfer spec, section 5). With `noValidate`, the server decides
 * and every message is Polish. The rows are kept on a refusal (P08); an edit hides a stale
 * form-level message (prototype fix 2). Adding Members and rows needs JavaScript; a native
 * POST with valid fields still settles and redirects (M5). Enter never submits; only the two
 * save buttons save, and „Zapisz i przejdź do następnego” moves on to the next Transfer (#87).
 * A complete, unambiguous suggestion opens filled in, and still saves only on a button press.
 */
export function SettleTransferForm({
  data,
  suggestion,
  from,
  cursor,
}: {
  data: SettleFormData;
  /** What the title and Sender suggest (#87). */
  suggestion: SettleSuggestion;
  from: "new" | null;
  /** This Transfer's queue cursor: „Pomiń” and „Przejdź do następnego” go on after it. */
  cursor: string;
}) {
  const [serverState, formAction, pending] = useActionState<SettleTransferState, FormData>(
    settleTransferAction,
    null,
  );
  const context = useMemo(() => settleFormContext(data), [data]);
  const reducer = useMemo(() => settleFormReducer(context), [context]);
  const [state, dispatch] = useReducer(reducer, suggestion.fill, (fill) =>
    initialSettleFormState(context, fill),
  );
  const [dismissed, setDismissed] = useState<SettleTransferState>(null);
  const [submittedKeys, setSubmittedKeys] = useState<number[]>([]);
  const [editedKeys, setEditedKeys] = useState<ReadonlySet<number>>(new Set());
  const pickerRef = useRef<HTMLInputElement>(null);
  const idPrefix = formIdPrefix(data.transfer.id);
  // The control to focus after the next render: a block's „Zmień członka” button once its
  // search closes, since the search field itself is gone.
  const focusAfterRender = useRef<string | null>(null);

  useEffect(() => {
    if (focusAfterRender.current === null) return;
    document.getElementById(focusAfterRender.current)?.focus();
    focusAfterRender.current = null;
  });

  function onEvent(event: SettleFormEvent) {
    // Only an edit makes a server message stale (prototype fix 2): leaving a field or using
    // the search changes nothing that was submitted.
    const edited = editedRowKeys(state, reducer(state, event));
    dispatch(event);
    if (edited.length > 0) {
      if (serverState !== dismissed) setDismissed(serverState);
      setEditedKeys((current) => new Set([...current, ...edited]));
    }
    if (event.type === "addMember") pickerRef.current?.focus();
    if (event.type === "changeMember" || event.type === "cancelChange") {
      const block = state.blocks.find((candidate) => candidate.memberId === state.changing);
      if (block) focusAfterRender.current = changeButtonId(idPrefix, block);
    }
  }

  return (
    <SettleTransferFormView
      action={formAction}
      context={context}
      suggestion={suggestion}
      state={state}
      serverState={serverState === dismissed ? null : serverState}
      rowErrors={currentRowErrors(rowErrorsOf(serverState, submittedKeys), editedKeys)}
      pending={pending}
      from={from}
      cursor={cursor}
      idPrefix={idPrefix}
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
  suggestion: SettleSuggestion;
  state: SettleFormState;
  /** The last result, or null once an edit made it stale. */
  serverState: SettleTransferState;
  rowErrors: RowErrors;
  pending: boolean;
  from: "new" | null;
  cursor: string;
  /**
   * Prefixes every element id. Cache Components keep a left settle page in the DOM, hidden
   * (React Activity), so ids are made unique per Transfer: a label, `aria-describedby` or
   * focus target must never resolve to the hidden form. Empty in markup tests.
   */
  idPrefix?: string;
  onEvent: (event: SettleFormEvent) => void;
  onSubmit: () => void;
  pickerRef?: RefObject<HTMLInputElement | null>;
}

/** The form's markup for a given state. Separate from the hooks so it renders in tests. */
export function SettleTransferFormView({
  action,
  context,
  suggestion,
  state,
  serverState,
  rowErrors,
  pending,
  from,
  cursor,
  idPrefix = "",
  onEvent,
  onSubmit,
  pickerRef,
}: SettleTransferFormViewProps) {
  const { transfer, members } = context.data;
  const added = new Set(state.blocks.map((block) => block.memberId));
  const errorCode =
    serverState && !serverState.ok && "error" in serverState ? serverState.error : null;
  // Plain links to the resolver (#87): see `settleQueueHref`.
  const next = settleQueueHref(cursor);

  return (
    <form
      action={action}
      onSubmit={onSubmit}
      onKeyDown={onFormKeyDown}
      noValidate
      className="flex w-full max-w-2xl flex-col gap-6 rounded-xl border bg-card p-4 sm:p-6"
    >
      <input type="hidden" name="transferId" value={transfer.id} />
      <input type="hidden" name="version" value={String(transfer.version)} />
      <input type="hidden" name="allocations" value={serializeRows(state)} />

      {/* The suggestion's status at the top of „Przypisania” (#87 design). */}
      <SuggestionPanel
        suggestion={suggestion}
        announcement={state.announcement}
        context={context}
        added={added}
        onAdd={(memberId) => onEvent({ type: "addMember", memberId })}
      />

      {state.blocks.map((block) => (
        <MemberBlockView
          key={block.key}
          idPrefix={idPrefix}
          context={context}
          reasons={suggestionReasons(suggestion, block.memberId)}
          block={block}
          changing={state.changing === block.memberId}
          added={added}
          rowErrors={rowErrors}
          onEvent={onEvent}
        />
      ))}

      {/* After the blocks (#87 design): with Members added, it adds one more. */}
      <MemberSearch
        id={`${idPrefix}settle-member`}
        label={state.blocks.length > 0 ? "Dodaj członka" : "Wyszukaj członka"}
        placeholder="Nazwisko lub imię"
        members={members}
        taken={added}
        onChoose={(memberId) => onEvent({ type: "addMember", memberId })}
        inputRef={pickerRef}
      />

      <p className="rounded-lg bg-muted p-4 font-semibold tabular-nums">
        {totalsText(context, state)}
      </p>

      <div className="flex flex-col gap-2">
        <FormError id={`${idPrefix}settle-error`} message={settleFormMessage(serverState)} />
        {errorCode !== null && MOVE_ON_CODES.has(errorCode) ? (
          <p className="flex flex-wrap gap-x-4 gap-y-2">
            <a href={next} className="font-medium underline underline-offset-4">
              Przejdź do następnego
            </a>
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

      {/* Pinned to the viewport's bottom, so a filled-in form is confirmed without scrolling.
          Below 520 px of form width the primary action takes the full width (#87 design). */}
      <div className="@container sticky bottom-0 z-10 -mx-4 -mb-4 rounded-b-xl border-t bg-card px-4 py-3 sm:-mx-6 sm:-mb-6 sm:px-6">
        <div className="grid grid-cols-2 gap-3 @min-[520px]:flex @min-[520px]:flex-wrap">
          <Button
            type="submit"
            name="then"
            value="next"
            size="lg"
            disabled={pending}
            className="col-span-2"
          >
            {pending ? "Zapisywanie…" : "Zapisz i przejdź do następnego"}
          </Button>
          <Button type="submit" variant="outline" size="lg" disabled={pending}>
            Zapisz i zamknij
          </Button>
          {/* From the add form, the Transfer was just saved: leave it for later (P11). */}
          {from === "new" ? (
            <Link
              href={transferSavedHref(transfer.id)}
              className={buttonVariants({ variant: "ghost", size: "lg" })}
            >
              Rozlicz później
            </Link>
          ) : (
            <a href={next} className={buttonVariants({ variant: "ghost", size: "lg" })}>
              Pomiń
            </a>
          )}
        </div>
      </div>
    </form>
  );
}

/** Suggestion states that need the Operator's choice, shown in the attention colour too. */
const SUGGESTION_WARNINGS = new Set(["ambiguous", "not_whole"]);

/**
 * #87: the suggestion's status and its candidates, each with their reasons and a „Dodaj”
 * that adds them with their offer. Under a filled-in suggestion, the candidates not filled
 * in are folded under „Inne dopasowania”.
 *
 * The status is the form's one `role="status"` region (spec, Suggestion states): it reads
 * the suggestion's state until the Operator's last action announces something, and again
 * once an action clears it.
 */
export function SuggestionPanel({
  suggestion,
  announcement,
  context,
  added,
  onAdd,
}: {
  suggestion: SettleSuggestion;
  /** What the Operator's last action announced, or "" for nothing. */
  announcement: string;
  context: SettleFormContext;
  /** The Members that have a block: their candidate reads „Dodany” instead of „Dodaj”. */
  added: ReadonlySet<string>;
  onAdd: (memberId: string) => void;
}) {
  const filled = suggestion.outcome === "filled";
  const filledIds = new Set(suggestion.fill?.map((entry) => entry.memberId) ?? []);
  const others = suggestion.candidates.filter((candidate) => !filledIds.has(candidate.memberId));
  const list = (candidates: SettleSuggestionCandidate[]) => (
    <ul className="flex flex-col">
      {candidates.map((candidate) => (
        <CandidateView
          key={candidate.memberId}
          candidate={candidate}
          label={context.member(candidate.memberId)?.label ?? ""}
          added={added.has(candidate.memberId)}
          onAdd={onAdd}
        />
      ))}
    </ul>
  );
  return (
    <div
      className={cn(
        "flex flex-col gap-2 rounded-lg p-4 text-sm",
        filled ? "bg-accent text-accent-foreground" : "bg-muted",
      )}
    >
      <p
        role="status"
        className={cn(
          "font-semibold",
          announcement === "" && SUGGESTION_WARNINGS.has(suggestion.outcome) && "text-attention",
        )}
      >
        {announcement === "" ? SUGGESTION_MESSAGES[suggestion.outcome] : announcement}
      </p>
      {filled ? (
        others.length > 0 ? (
          <details>
            <summary className="cursor-pointer font-semibold">
              Inne dopasowania ({others.length})
            </summary>
            {list(others)}
          </details>
        ) : null
      ) : suggestion.candidates.length > 0 ? (
        list(suggestion.candidates)
      ) : null}
    </div>
  );
}

function CandidateView({
  candidate,
  label,
  added,
  onAdd,
}: {
  candidate: SettleSuggestionCandidate;
  label: string;
  added: boolean;
  onAdd: (memberId: string) => void;
}) {
  return (
    <li className="flex flex-col gap-1.5 border-t py-2.5 first:border-t-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold">{label}</span>
        {added ? (
          <span className="text-muted-foreground">Dodany</span>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onAdd(candidate.memberId)}
          >
            Dodaj
            <span className="sr-only">: {label}</span>
          </Button>
        )}
      </div>
      <SuggestionReasons reasons={candidate.reasons} />
    </li>
  );
}

/** A Member's reasons, in words; „pasuje kilku członków” also in the attention colour. */
export function SuggestionReasons({ reasons }: { reasons: SettleSuggestionCandidate["reasons"] }) {
  if (reasons.length === 0) return null;
  return (
    <ul aria-label="Powody sugestii" className="flex flex-wrap gap-1.5">
      {reasons.map((reason) => (
        <li
          key={suggestionReasonText(reason)}
          className={cn(
            "rounded-full border px-2 py-0.5 text-xs",
            reason.code === "ambiguous" && "border-attention text-attention",
          )}
        >
          {suggestionReasonText(reason)}
        </li>
      ))}
    </ul>
  );
}

/** The id prefix of one Transfer's settle form: the end of its UUID, random in UUIDv7. */
export function formIdPrefix(transferId: string): string {
  return `t${transferId.replace(/-/g, "").slice(-12)}-`;
}

/** The id of a block's „Zmień członka” button, which takes focus back when its search closes. */
function changeButtonId(idPrefix: string, block: MemberBlock): string {
  return `${idPrefix}block-${block.key}-change`;
}

function MemberBlockView({
  idPrefix,
  context,
  reasons,
  block,
  changing,
  added,
  rowErrors,
  onEvent,
}: {
  idPrefix: string;
  context: SettleFormContext;
  /** Why the suggestion named this Member, if it did (#87). */
  reasons: SettleSuggestionCandidate["reasons"];
  block: MemberBlock;
  /** Whether the block shows its „Zmień członka” search. */
  changing: boolean;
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
      <SuggestionReasons reasons={reasons} />
      {changing ? (
        <MemberSearch
          id={`${idPrefix}block-${block.key}-member`}
          label="Zmień członka"
          placeholder="Wyszukaj innego członka"
          members={context.data.members}
          taken={added}
          onChoose={(to) => onEvent({ type: "changeMember", memberId: block.memberId, to })}
          onEscape={() => onEvent({ type: "cancelChange" })}
          focusOnMount
        />
      ) : null}
      <div className="text-sm">
        <p>Składki należne od: {summary?.duesStart}</p>
        <p>Składka opłacona do: {summary?.paidThrough}</p>
      </div>
      {block.rows.map((row, index) => (
        <RowView
          key={row.key}
          idPrefix={idPrefix}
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
        {changing ? null : (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            id={changeButtonId(idPrefix, block)}
            onClick={() => onEvent({ type: "startChange", memberId: block.memberId })}
          >
            Zmień członka
            <span className="sr-only">: {label}</span>
          </Button>
        )}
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
  idPrefix,
  context,
  block,
  row,
  position,
  memberLabel,
  errors,
  onEvent,
}: {
  idPrefix: string;
  context: SettleFormContext;
  block: MemberBlock;
  row: FormRow;
  position: number;
  memberLabel: string;
  errors: Partial<Record<SettlementRowField, string[]>>;
  onEvent: (event: SettleFormEvent) => void;
}) {
  const id = `${idPrefix}row-${row.key}`;
  const note = rowNote(context, block, row);
  const memberId = block.memberId;
  const options = yearOptions(context, memberId, heldYears(block, row));
  const invalid = (field: SettlementRowField) => (errors[field]?.length ?? 0) > 0;
  const describedBy = (field: SettlementRowField, extra: (string | null)[] = []) =>
    [...extra, invalid(field) ? `${id}-${field}-error` : null].filter(Boolean).join(" ") ||
    undefined;
  // A Member error belongs to the whole row: it is announced with the year.
  const yearDescribedBy = describedBy("year", [invalid("member") ? `${id}-member-error` : null]);
  // Whether Enter already committed the amount as typed: leaving the field then commits
  // nothing new, and a second commit would clear the R09 announcement Enter just made.
  const committedByEnter = useRef(false);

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
            onChange={(event) => {
              committedByEnter.current = false;
              onEvent({ type: "setAmount", memberId, key: row.key, amount: event.target.value });
            }}
            onBlur={() => {
              if (committedByEnter.current) committedByEnter.current = false;
              else onEvent({ type: "commitAmount", memberId, key: row.key });
            }}
            // Enter commits the amount as leaving the field does (R09); the form swallows
            // the submit (#87).
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                onEvent({ type: "commitAmount", memberId, key: row.key });
                committedByEnter.current = true;
              }
            }}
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
