declare const idBrand: unique symbol;

type Id<Name extends string> = string & { readonly [idBrand]: Name };

/** Branded identifiers: the compiler rejects passing a MemberId where a TransferId is expected. */
export type OrganizationId = Id<"OrganizationId">;
export type MemberId = Id<"MemberId">;
export type TransferId = Id<"TransferId">;

export const organizationId = (value: string) => value as OrganizationId;
export const memberId = (value: string) => value as MemberId;
export const transferId = (value: string) => value as TransferId;
