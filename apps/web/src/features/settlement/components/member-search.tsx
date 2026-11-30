"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import { Field, FieldLabel } from "@/components/ui/field";
import type { SettleMember } from "../queries";
import { matchesMemberSearch } from "./settle-form-state";

export const NO_MEMBER_FOUND = "Nie znaleziono członka.";

/** An item's text: the label, and why it cannot be chosen when its Member already has a block. */
export function memberItemText(member: SettleMember, taken: ReadonlySet<string>): string {
  return taken.has(member.id) ? `${member.label} – już dodany` : member.label;
}

export interface MemberSearchProps {
  id: string;
  label: string;
  placeholder: string;
  members: readonly SettleMember[];
  /** Members that already have a block: listed, disabled, as „– już dodany”. */
  taken: ReadonlySet<string>;
  onChoose: (memberId: string) => void;
  /** Escape closes the search (the block's „Zmień członka”). */
  onEscape?: () => void;
  /** Focus the field when it appears (it opens on a button press). */
  focusOnMount?: boolean;
  inputRef?: RefObject<HTMLInputElement | null>;
}

/**
 * The searchable Member picker (#87, D54): typing filters the Members by name, ignoring case
 * and diacritics, and choosing one calls `onChoose` at once; the field then empties for the
 * next Member. Needs JavaScript, like adding a Member did before (spec, Edge cases).
 */
export function MemberSearch({
  id,
  label,
  placeholder,
  members,
  taken,
  onChoose,
  onEscape,
  focusOnMount = false,
  inputRef,
}: MemberSearchProps) {
  const [query, setQuery] = useState("");
  const ownRef = useRef<HTMLInputElement>(null);
  const ref = inputRef ?? ownRef;

  useEffect(() => {
    if (focusOnMount) ref.current?.focus();
    // Only when the field appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Whether an item is highlighted, so Enter has a Member to choose.
  const highlighted = useRef(false);

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Combobox<SettleMember>
        items={members as SettleMember[]}
        // Never holds a choice: a chosen Member becomes a block and the field empties.
        value={null}
        onValueChange={(member) => {
          setQuery("");
          if (member) onChoose(member.id);
        }}
        inputValue={query}
        onInputValueChange={(value, details) => {
          // Choosing an item would write its label into the field; it empties instead.
          setQuery(details.reason === "item-press" ? "" : value);
        }}
        itemToStringLabel={(member) => member.label}
        isItemEqualToValue={(item, value) => item.id === value.id}
        filter={(member, text) => matchesMemberSearch(member.label, text)}
        onItemHighlighted={(member) => {
          highlighted.current = member !== undefined;
        }}
      >
        <ComboboxInput
          id={id}
          ref={ref}
          placeholder={placeholder}
          onKeyDown={(event) => {
            if (event.key === "Escape" && onEscape) onEscape();
            // With nothing highlighted, Base UI closes the list and empties the field so that
            // the form can submit. The settle form never submits on Enter (#87), so the typed
            // text and „Nie znaleziono członka.” stay instead.
            if (event.key === "Enter" && !highlighted.current) event.preventBaseUIHandler();
          }}
        />
        <ComboboxContent>
          <ComboboxEmpty>{NO_MEMBER_FOUND}</ComboboxEmpty>
          <ComboboxList>
            {(member: SettleMember) => (
              <ComboboxItem key={member.id} value={member} disabled={taken.has(member.id)}>
                {memberItemText(member, taken)}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </Field>
  );
}
