// Every Operator action and query, keyed by `module#export` (operator-only spec, section 4).
// Each entry holds the callable imported from that module, so the key and the function
// cannot drift apart, and each action entry its named actions, checked against its source
// (named-actions spec, section 5). authorization-matrix.int.test.ts runs every entry for
// every caller, and fails when an `operatorAction` in `src/features` has no entry here.
//
// An Operator story adds its actions and queries here in the same PR (CODE_REVIEW.md).
import { randomUUID } from "node:crypto";
import { expect } from "vitest";
import {
  correctTransferAction,
  createTransferAction,
  createTransferAndSettleAction,
  deleteTransferAction,
} from "@/features/transfers/actions";
import {
  countUnsettledTransfers,
  getTransferDeletion,
  getTransferForEdit,
  listTransfers,
  organizationCurrency,
  type TransferDeletion,
  type TransferForEdit,
  type TransferPage,
} from "@/features/transfers/queries";
import {
  settleHref,
  settleQueueDoneHref,
  transferCorrectedHref,
  transferDeletedHref,
  transferSavedHref,
  transfersImportedHref,
} from "@/features/transfers/routes";
import {
  importTransfersAction,
  previewTransferImportAction,
} from "@/features/transfers/import/actions";
import type { ImportPreview } from "@/features/transfers/import/preview";
import { listTransferMatchKeys } from "@/features/transfers/import/queries";
import { listMembers, type MemberListPage, type MemberListRow } from "@/features/members/queries";
import { memberYearWindow } from "@/features/members/year-window";
import { settleTransferAction } from "@/features/settlement/actions";
import {
  getSettleForm,
  resolveSettleQueue,
  type SettleForm,
  type SettleQueueStep,
} from "@/features/settlement/queries";
import {
  calendarDateFromIso,
  currencyFromCode,
  moneyFromMinorUnits,
  transferMatchKey,
} from "@open-members/core";
import type { ActionResult, WrappedAction } from "@/server/action-wrappers";
import type { OrgContext } from "@/server/org-context";
import type { Permission } from "@/server/permissions";
import { csvFile, utf8Bytes } from "../../support/bank-exports";
import { fixtureListProfileIds, fixtureRenameProfileAction } from "./fixtures";
import type { Row, Snapshot } from "./probes";
import type { World } from "./world";

/** A field's value: text, or a `File` for an upload (import-csv spec, Verification plan). */
export type ActionInput = Record<string, string | File>;

export interface ActionOperation {
  kind: "action";
  key: string;
  action: WrappedAction<unknown>;
  /**
   * The action's named actions, exactly as its `operatorAction` call lists them (named-actions
   * spec, section 5). The matrix checks this list against the source and refuses a caller who
   * lacks any one of them.
   */
  permissions: readonly [Permission, ...Permission[]];
  validInput(world: World): ActionInput;
  /** Asserts the exact successful change, so a no-op cannot pass as success. */
  expectEffect(world: World, before: Snapshot, after: Snapshot): void;
  /**
   * For an action that takes a target or related-record id: the valid input with a target
   * in Organization B, and with a well-formed id that does not exist. Both or neither.
   */
  crossOrgTargetInput?(world: World): ActionInput;
  missingTargetInput?(world: World): ActionInput;
  /** Repeats every case with the input encoded as `FormData`. */
  formData?: boolean;
  /**
   * For an action whose success ends with `redirect()`: the exact target the valid call
   * must redirect to, given the snapshots around it. Without it, success is `{ ok: true }`.
   */
  successRedirect?(world: World, before: Snapshot, after: Snapshot): string;
  /**
   * For an action that returns data: asserts the Operator of A's successful result, so a
   * read that answers the wrong thing cannot pass as success.
   */
  expectResult?(world: World, result: ActionResult<unknown>): void;
}

export interface QueryOperation {
  kind: "query";
  key: string;
  run(ctx: OrgContext, world: World): Promise<unknown>;
  /** Exactly what the Operator of A must get. Must not be empty. */
  expectedForA(world: World): unknown;
}

export type OperatorOperation = ActionOperation | QueryOperation;

const FIXTURES = "tests/integration/authorization/fixtures.ts";
const RENAMED_TO = "Alina";

function firstRow(rows: readonly { id: string }[]): string {
  const [row] = rows;
  if (!row) throw new Error("The world has no rows in this Organization.");
  return row.id;
}

/** The snapshot with one profile renamed; its `updated_at` may change, nothing else. */
function withRenamedProfile(snapshot: Snapshot, profileId: string): Snapshot {
  const rename = (row: Row): Row =>
    row.id === profileId ? { ...row, first_name: RENAMED_TO, updated_at: expect.any(Date) } : row;
  return { ...snapshot, member_profiles: (snapshot.member_profiles ?? []).map(rename) };
}

const TRANSFERS = "src/features/transfers";
const MEMBERS = "src/features/members";
const matrixWindow = memberYearWindow("2025", unwrap(calendarDateFromIso("2026-11-29")));

/** A's Members as the list shows them, on one page: all share a last name, none has paid. */
function memberListOfA(world: World): MemberListPage {
  const rows = [...world.a.profiles]
    .sort(
      (left, right) =>
        left.lastName.localeCompare(right.lastName, "pl") ||
        left.firstName.localeCompare(right.firstName, "pl") ||
        left.membershipNumber - right.membershipNumber,
    )
    .map((profile): MemberListRow => ({
      membershipNumber: profile.membershipNumber,
      firstName: profile.firstName,
      lastName: profile.lastName,
      paidYears: [],
      partialYears: [],
    }));
  const currency = "PLN" as MemberListPage["currency"];
  return { rows, page: 1, pageCount: 1, total: rows.length, currency };
}

/** The `transfers` rows in `after` that are not in `before`. */
export function addedTransferRows(before: Snapshot, after: Snapshot): Row[] {
  const known = new Set((before.transfers ?? []).map((row) => row.id));
  return (after.transfers ?? []).filter((row) => !known.has(row.id));
}

function onlyAddedTransferId(before: Snapshot, after: Snapshot): string {
  const [row, ...others] = addedTransferRows(before, after);
  if (!row || others.length > 0) throw new Error("Expected exactly one new transfers row.");
  return String(row.id);
}

/** A's Transfers as the register lists them, on one page. */
function transferPageOfA(world: World): TransferPage {
  const rows = world.a.transfers.map((transfer) => ({
    id: transfer.id,
    transferDate: transfer.transferDate.toISOString().slice(0, 10),
    amountMinor: Number(transfer.amountMinor),
    currency: transfer.currency,
    sender: transfer.sender,
    title: transfer.title,
    settled: false,
  }));
  return {
    rows,
    page: 1,
    pageCount: 1,
    total: rows.length,
    unsettledTotal: rows.length,
    savedId: null,
    settledId: null,
    correctedId: null,
    deleted: false,
    imported: null,
  } as TransferPage;
}

/** A's first Transfer as the edit page reads it: unsettled, at version 1. */
function transferForEditOfA(world: World): TransferForEdit {
  const [transfer] = world.a.transfers;
  if (!transfer) throw new Error("The world has no Transfers in A.");
  return {
    id: transfer.id,
    version: transfer.version,
    transferDate: transfer.transferDate.toISOString().slice(0, 10),
    amountMinor: Number(transfer.amountMinor),
    currency: transfer.currency,
    sender: transfer.sender,
    title: transfer.title,
    settled: false,
  } as TransferForEdit;
}

/** A's first Transfer (2026-11-02, 240 zł) corrected in every field, at version 1. */
function correctInputOfA(world: World): ActionInput {
  return {
    transferId: firstRow(world.a.transfers),
    version: "1",
    transferDate: "2026-11-01",
    amount: "200,50",
    sender: " Alicja Poprawiona ",
    title: "Składka 2026 Alicja",
  };
}

const TRANSFER_IMPORT = "src/features/transfers/import";

/**
 * A two-operation export: the first identical to A's first Transfer (2026-11-02, 240 zł)
 * with its Sender in capitals and an address, the second new. Dated around B's Transfer
 * (2026-11-10), so a key query that ignored the Organization would read B's.
 */
function importPreviewInputOfA(): ActionInput {
  const text = [
    '"Data księgowania","Kwota","Waluta","Dane kontrahenta","Tytuł operacji"',
    '"2026-11-02","240,00","PLN","ALICJA TESTOWA|UL. TESTOWA 1","Składka 2027 Alicja"',
    '"2026-11-12","120,00","PLN","OLGA NOWA|UL. TESTOWA 2","Składka 2027 Olga"',
  ].join("\n");
  return { file: csvFile(utf8Bytes(text)) };
}

/** Two ticked rows as the import page sends them. */
function importRowsOfA(): ActionInput {
  return {
    rows: JSON.stringify([
      {
        transferDate: "2026-11-12",
        amountMinor: "12000",
        sender: "OLGA NOWA",
        title: "Składka 2027 Olga",
      },
      { transferDate: "2026-11-13", amountMinor: "6050", sender: "PIOTR NOWY", title: "Darowizna" },
    ]),
  };
}

function unwrap<T>(result: { ok: true; value: T } | { ok: false; error: unknown }): T {
  if (!result.ok) throw new Error(String(result.error));
  return result.value;
}

/** A's Transfers' match keys, sorted, as the import's preview reads them. */
function matchKeysOfA(world: World): string[] {
  return world.a.transfers
    .map((transfer) =>
      transferMatchKey({
        transferDate: unwrap(calendarDateFromIso(transfer.transferDate.toISOString().slice(0, 10))),
        amount: unwrap(moneyFromMinorUnits(Number(transfer.amountMinor))),
        currency: unwrap(currencyFromCode(transfer.currency)),
        sender: transfer.sender,
        title: transfer.title,
      }),
    )
    .sort();
}

const SETTLEMENT = "src/features/settlement";

/** A stored Transfer's settle queue cursor, built here rather than by the code under test. */
function queueCursor(transfer: { id: string; transferDate: Date; createdAt: Date }): string {
  const date = transfer.transferDate.toISOString().slice(0, 10);
  return `${date}~${transfer.createdAt.getTime()}~${transfer.id}`;
}

/** A's first Transfer on its settle screen: unsettled, with every profile of A (D15). */
function settleFormOfA(world: World): SettleForm {
  const [transfer] = world.a.transfers;
  if (!transfer) throw new Error("The world has no Transfers in A.");
  const members = [...world.a.profiles]
    .sort(
      (left, right) =>
        left.firstName.localeCompare(right.firstName, "pl") ||
        left.membershipNumber - right.membershipNumber,
    )
    .map((profile) => ({
      id: profile.id,
      label: `${profile.lastName} ${profile.firstName} (#${String(profile.membershipNumber).padStart(4, "0")})`,
      duesStartDate: profile.duesStartDate.toISOString().slice(0, 10),
      allocatedByYear: [],
    }));
  return {
    kind: "unsettled",
    transfer: {
      id: transfer.id,
      version: transfer.version,
      transferDate: transfer.transferDate.toISOString().slice(0, 10),
      amountMinor: Number(transfer.amountMinor),
      currency: transfer.currency,
      sender: transfer.sender,
      title: transfer.title,
    },
    cursor: queueCursor(transfer),
    // A's other Transfer is older; B's later one is never counted or listed.
    queue: {
      unsettledTotal: 2,
      earlier: 1,
      previous: world.a.transfers
        .filter((other) => other.id !== transfer.id)
        .map((other) => ({
          id: other.id,
          transferDate: other.transferDate.toISOString().slice(0, 10),
          amountMinor: Number(other.amountMinor),
          currency: other.currency,
          sender: other.sender,
          title: other.title,
        })),
      upcoming: [],
    },
    rates: [{ validFrom: "2026-01-01", rate: 12_000, currency: "PLN" }],
    lastYear: Number(transfer.transferDate.toISOString().slice(0, 4)) + 10,
    members,
    // A's Transfer names none of A's Members (all surnamed „Member”), so nothing is suggested
    // (#87). The isolation of the Sender history is tested in settle-form.int.test.ts.
    suggestion: { outcome: "none", candidates: [], fill: null },
  } as unknown as SettleForm;
}

/** A's first Transfer (240 zł) settled as 120 zł to each of A's two plain profiles for 2026. */
function settleInputOfA(world: World): ActionInput {
  const [first, second] = world.a.rows;
  if (!first || !second) throw new Error("The world needs two profiles in A.");
  return {
    transferId: firstRow(world.a.transfers),
    version: "1",
    allocations: JSON.stringify([
      { memberId: first.id, duesYear: 2026, amount: "120" },
      { memberId: second.id, duesYear: 2026, amount: "120,00" },
    ]),
    // „Zapisz i przejdź do następnego” (#87); settle-transfer.int.test.ts covers no `then`.
    then: "next",
  };
}

export const operatorOperations: OperatorOperation[] = [
  {
    kind: "action",
    key: `${FIXTURES}#fixtureRenameProfileAction`,
    action: fixtureRenameProfileAction,
    permissions: ["members.view"],
    validInput: (world) => ({ profileId: firstRow(world.a.rows), firstName: RENAMED_TO }),
    expectEffect(world, before, after) {
      const target = firstRow(world.a.rows);
      expect(before.member_profiles?.find((row) => row.id === target)?.first_name).not.toBe(
        RENAMED_TO,
      );
      expect(after).toEqual(withRenamedProfile(before, target));
    },
    crossOrgTargetInput: (world) => ({ profileId: firstRow(world.b.rows), firstName: RENAMED_TO }),
    missingTargetInput: () => ({ profileId: randomUUID(), firstName: RENAMED_TO }),
    formData: true,
  },
  {
    kind: "action",
    key: `${TRANSFERS}/actions.ts#createTransferAction`,
    action: createTransferAction,
    permissions: ["transfers.create"],
    // Dated in the past, so it never fails the no-future-date rule. Padded, to prove the
    // saved Sender and title are the trimmed ones. A's values never contain `B-`.
    validInput: () => ({
      transferDate: "2026-11-20",
      amount: "240,00",
      sender: "  Ewa Nowak ",
      title: " Składka 2027 Ewa i Kuba ",
    }),
    expectEffect(world, before, after) {
      const added = addedTransferRows(before, after);
      expect(added).toEqual([
        {
          id: expect.any(String),
          organization_id: world.a.id,
          transfer_date: new Date("2026-11-20T00:00:00.000Z"),
          amount_minor: 24_000n,
          currency: "PLN",
          sender: "Ewa Nowak",
          title: "Składka 2027 Ewa i Kuba",
          version: 1,
          created_at: expect.any(Date),
          updated_at: expect.any(Date),
        },
      ]);
      // Nothing else changes: no Allocation, no Member row (AC4, stage 1).
      expect({
        ...after,
        transfers: (after.transfers ?? []).filter((row) => !added.includes(row)),
      }).toEqual(before);
    },
    successRedirect: (_world, before, after) =>
      transferSavedHref(onlyAddedTransferId(before, after)),
    formData: true,
  },
  {
    kind: "action",
    key: `${TRANSFERS}/actions.ts#createTransferAndSettleAction`,
    action: createTransferAndSettleAction,
    permissions: ["transfers.create", "transfers.settle"],
    validInput: () => ({
      transferDate: "2026-11-20",
      amount: "240,00",
      sender: "Ewa Nowak",
      title: "Składka 2026 Ewa i Kuba",
    }),
    expectEffect(world, before, after) {
      const added = addedTransferRows(before, after);
      expect(added).toEqual([
        expect.objectContaining({
          organization_id: world.a.id,
          amount_minor: 24_000n,
          sender: "Ewa Nowak",
          title: "Składka 2026 Ewa i Kuba",
          version: 1,
        }),
      ]);
      // Saved unsettled: no Allocation, nothing else changes (D16).
      expect({
        ...after,
        transfers: (after.transfers ?? []).filter((row) => !added.includes(row)),
      }).toEqual(before);
    },
    successRedirect: (_world, before, after) =>
      settleHref(onlyAddedTransferId(before, after), "new"),
    formData: true,
  },
  {
    kind: "query",
    key: `${TRANSFERS}/queries.ts#listTransfers`,
    // Four times: a plain first page, and with `savedId`, `settledId` or `correctedId`
    // naming a Transfer of B (E19; settle-transfer and edit-transfer specs, Delta › transfers).
    run: async (ctx, world) => [
      await listTransfers(ctx, { page: 1 }),
      await listTransfers(ctx, { page: 1, savedId: firstRow(world.b.transfers) }),
      await listTransfers(ctx, { page: 1, settledId: firstRow(world.b.transfers) }),
      await listTransfers(ctx, { page: 1, correctedId: firstRow(world.b.transfers) }),
    ],
    expectedForA: (world) => [
      transferPageOfA(world),
      transferPageOfA(world),
      transferPageOfA(world),
      transferPageOfA(world),
    ],
  },
  {
    kind: "action",
    key: `${TRANSFERS}/actions.ts#correctTransferAction`,
    action: correctTransferAction,
    permissions: ["transfers.edit"],
    validInput: correctInputOfA,
    expectEffect(world, before, after) {
      const transferId = firstRow(world.a.transfers);
      // The four fields, the version and `updated_at` move; the currency and everything
      // else stay, and no other table changes (#15 handoff).
      const correct = (row: Row): Row =>
        row.id === transferId
          ? {
              ...row,
              transfer_date: new Date("2026-11-01T00:00:00.000Z"),
              amount_minor: 20_050n,
              sender: "Alicja Poprawiona",
              title: "Składka 2026 Alicja",
              version: 2,
              updated_at: expect.any(Date),
            }
          : row;
      const beforeRow = before.transfers?.find((row) => row.id === transferId);
      const afterRow = after.transfers?.find((row) => row.id === transferId);
      expect(beforeRow?.version).toBe(1);
      expect(after).toEqual({ ...before, transfers: (before.transfers ?? []).map(correct) });
      // `updated_at` really moves (E9), not only stays a date.
      expect((afterRow?.updated_at as Date).getTime()).toBeGreaterThan(
        (beforeRow?.updated_at as Date).getTime(),
      );
    },
    crossOrgTargetInput: (world) => ({
      ...correctInputOfA(world),
      transferId: firstRow(world.b.transfers),
    }),
    missingTargetInput: (world) => ({ ...correctInputOfA(world), transferId: randomUUID() }),
    successRedirect: (world) => transferCorrectedHref(firstRow(world.a.transfers)),
    formData: true,
  },
  {
    kind: "query",
    key: `${TRANSFERS}/queries.ts#getTransferForEdit`,
    // Twice: A's Transfer, and B's Transfer id, which must read as missing (matrix row 4).
    run: async (ctx, world) => [
      await getTransferForEdit(ctx, firstRow(world.a.transfers)),
      await getTransferForEdit(ctx, firstRow(world.b.transfers)),
    ],
    expectedForA: (world) => [transferForEditOfA(world), null],
  },
  {
    kind: "action",
    key: `${TRANSFERS}/actions.ts#deleteTransferAction`,
    action: deleteTransferAction,
    permissions: ["transfers.delete"],
    validInput: (world) => ({ transferId: firstRow(world.a.transfers), version: "1" }),
    expectEffect(world, before, after) {
      // The world's Transfers are unsettled: only A's first `transfers` row goes (D26).
      const transferId = firstRow(world.a.transfers);
      expect(before.transfers?.some((row) => row.id === transferId)).toBe(true);
      expect(after).toEqual({
        ...before,
        transfers: (before.transfers ?? []).filter((row) => row.id !== transferId),
      });
    },
    crossOrgTargetInput: (world) => ({ transferId: firstRow(world.b.transfers), version: "1" }),
    missingTargetInput: () => ({ transferId: randomUUID(), version: "1" }),
    // A's first Transfer is the newest of A, so it was on page 1.
    successRedirect: () => transferDeletedHref(1),
    formData: true,
  },
  {
    kind: "query",
    key: `${TRANSFERS}/queries.ts#getTransferDeletion`,
    // Twice: A's unsettled Transfer, and B's Transfer id, which must read as missing.
    // transfer-deletion.int.test.ts covers a settled Transfer's Members and Allocations.
    run: async (ctx, world) => [
      await getTransferDeletion(ctx, firstRow(world.a.transfers)),
      await getTransferDeletion(ctx, firstRow(world.b.transfers)),
    ],
    expectedForA: (world): [TransferDeletion, null] => [
      { transfer: transferForEditOfA(world), allocations: [], members: [] },
      null,
    ],
  },
  {
    kind: "action",
    key: `${SETTLEMENT}/actions.ts#settleTransferAction`,
    action: settleTransferAction,
    permissions: ["transfers.settle"],
    validInput: settleInputOfA,
    expectEffect(world, before, after) {
      const transferId = firstRow(world.a.transfers);
      const known = new Set((before.allocations ?? []).map((row) => row.id));
      const added = (after.allocations ?? []).filter((row) => !known.has(row.id));
      const allocation = (memberId: string) => ({
        id: expect.any(String),
        organization_id: world.a.id,
        transfer_id: transferId,
        member_id: memberId,
        dues_year: 2026,
        amount_minor: 12_000n,
        currency: "PLN",
        rate_minor: 12_000n,
        created_at: expect.any(Date),
      });
      expect(added).toHaveLength(2);
      expect(added).toEqual(
        expect.arrayContaining(world.a.rows.slice(0, 2).map((row) => allocation(row.id))),
      );
      // The claimed Transfer's version moves on; nothing else changes.
      const bump = (row: Row): Row =>
        row.id === transferId
          ? { ...row, version: Number(row.version) + 1, updated_at: expect.any(Date) }
          : row;
      expect({
        ...after,
        allocations: (after.allocations ?? []).filter((row) => known.has(row.id)),
      }).toEqual({ ...before, transfers: (before.transfers ?? []).map(bump) });
    },
    crossOrgTargetInput: (world) => ({
      ...settleInputOfA(world),
      transferId: firstRow(world.b.transfers),
    }),
    missingTargetInput: (world) => ({ ...settleInputOfA(world), transferId: randomUUID() }),
    // No unsettled Transfer of A comes after the settled one, so the completion state: never
    // B's Transfer, which is dated later.
    successRedirect: () => settleQueueDoneHref(true),
    formData: true,
  },
  {
    kind: "query",
    key: `${SETTLEMENT}/queries.ts#getSettleForm`,
    // Twice: A's Transfer, and B's Transfer id, which must read as missing (matrix row 4).
    run: async (ctx, world) => [
      await getSettleForm(ctx, firstRow(world.a.transfers)),
      await getSettleForm(ctx, firstRow(world.b.transfers)),
    ],
    expectedForA: (world) => [settleFormOfA(world), null],
  },
  {
    kind: "query",
    key: `${SETTLEMENT}/queries.ts#resolveSettleQueue`,
    // From the oldest, after A's older Transfer, and after B's Transfer, which is dated later
    // than all of A's: a query that ignored the Organization would open B's or count it.
    run: async (ctx, world) => {
      const [newer, older] = world.a.transfers;
      const [ofB] = world.b.transfers;
      if (!newer || !older || !ofB) throw new Error("The world lost a Transfer.");
      return [
        await resolveSettleQueue(ctx, undefined),
        await resolveSettleQueue(ctx, queueCursor(older)),
        await resolveSettleQueue(ctx, queueCursor(ofB)),
      ];
    },
    expectedForA: (world): SettleQueueStep[] => [
      { kind: "next", transferId: world.a.transfers[1]?.id ?? "" },
      { kind: "next", transferId: firstRow(world.a.transfers) },
      { kind: "done", unsettled: 2 },
    ],
  },
  {
    kind: "query",
    key: `${TRANSFERS}/queries.ts#countUnsettledTransfers`,
    run: (ctx) => countUnsettledTransfers(ctx),
    expectedForA: (world) => world.a.transfers.length,
  },
  {
    kind: "query",
    key: `${TRANSFERS}/queries.ts#organizationCurrency`,
    // B's currency is EUR, which the core does not support: reading B's row would throw.
    run: (ctx) => organizationCurrency(ctx),
    expectedForA: () => "PLN",
  },
  {
    kind: "action",
    key: `${TRANSFER_IMPORT}/actions.ts#previewTransferImportAction`,
    action: previewTransferImportAction,
    permissions: ["transfers.import"],
    validInput: importPreviewInputOfA,
    // A read: nothing changes.
    expectEffect(_world, before, after) {
      expect(after).toEqual(before);
    },
    // The first row matches A's first Transfer and is marked (D28); the second is new.
    expectResult(_world, result) {
      const expected = {
        operationCount: 2,
        currency: "PLN",
        rows: [
          {
            line: 2,
            transferDate: "2026-11-02",
            amountMinor: 24_000,
            sender: "ALICJA TESTOWA",
            title: "Składka 2027 Alicja",
            possibleDuplicate: true,
          },
          {
            line: 3,
            transferDate: "2026-11-12",
            amountMinor: 12_000,
            sender: "OLGA NOWA",
            title: "Składka 2027 Olga",
            possibleDuplicate: false,
          },
        ],
        leftOut: {},
      } as unknown as ImportPreview;
      expect(result).toEqual({ ok: true, data: expected });
    },
    formData: true,
  },
  {
    kind: "action",
    key: `${TRANSFER_IMPORT}/actions.ts#importTransfersAction`,
    action: importTransfersAction,
    permissions: ["transfers.import"],
    validInput: importRowsOfA,
    expectEffect(world, before, after) {
      const added = addedTransferRows(before, after);
      const row = (transferDate: string, amount: bigint, sender: string, title: string) => ({
        id: expect.any(String),
        organization_id: world.a.id,
        transfer_date: new Date(`${transferDate}T00:00:00.000Z`),
        amount_minor: amount,
        currency: "PLN",
        sender,
        title,
        version: 1,
        created_at: expect.any(Date),
        updated_at: expect.any(Date),
      });
      expect(added).toHaveLength(2);
      expect(added).toEqual(
        expect.arrayContaining([
          row("2026-11-12", 12_000n, "OLGA NOWA", "Składka 2027 Olga"),
          row("2026-11-13", 6_050n, "PIOTR NOWY", "Darowizna"),
        ]),
      );
      // Saved unsettled: no Allocation, nothing else changes.
      expect({
        ...after,
        transfers: (after.transfers ?? []).filter((row) => !added.includes(row)),
      }).toEqual(before);
    },
    successRedirect: () => transfersImportedHref(2),
    formData: true,
  },
  {
    kind: "query",
    key: `${TRANSFER_IMPORT}/queries.ts#listTransferMatchKeys`,
    // A range covering every Transfer of the world, B's included. Keys are lower-cased, so
    // a B key would not carry `B-`; the exact expected list catches it instead.
    run: (ctx) =>
      listTransferMatchKeys(ctx, {
        from: unwrap(calendarDateFromIso("2026-01-01")),
        to: unwrap(calendarDateFromIso("2026-12-31")),
      }),
    expectedForA: matchKeysOfA,
  },
  {
    kind: "query",
    key: `${MEMBERS}/queries.ts#listMembers`,
    // B's Members have Allocation-free profiles too; the B marker on their names shows a leak.
    run: (ctx) =>
      Promise.all([
        listMembers(ctx, { page: 1 }),
        listMembers(ctx, { page: 1, window: matrixWindow }),
      ]),
    expectedForA(world) {
      const compact = memberListOfA(world);
      const rows = compact.rows.map(({ membershipNumber, firstName, lastName }) => ({
        membershipNumber,
        firstName,
        lastName,
        cells: [
          { state: "notApplicable" },
          { state: "unpaid" },
          { state: "future" },
          { state: "future" },
        ],
      }));
      return [compact, { ...compact, window: matrixWindow, rows }];
    },
  },
  {
    kind: "query",
    key: `${FIXTURES}#fixtureListProfileIds`,
    run: (ctx) => fixtureListProfileIds(ctx),
    expectedForA: (world) => world.a.profiles.map(({ id, firstName }) => ({ id, firstName })),
  },
];
