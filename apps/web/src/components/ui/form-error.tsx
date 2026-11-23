/**
 * Form-level error, for failures that belong to no single field
 * (for example "Nieprawidłowy e-mail lub hasło.").
 *
 * The live region is always rendered, even when empty: screen readers announce a change
 * inside a region that already exists, but often miss a region that appears with its text.
 * The message is text, so colour is never the only signal. There is no tinted background:
 * destructive text on a destructive tint falls below 4.5:1 contrast in light mode.
 */
function FormError({
  className,
  message,
  ...props
}: Omit<React.ComponentProps<"div">, "children"> & {
  message?: string | null;
}) {
  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      data-slot="form-error"
      className={className}
      {...props}
    >
      {message ? (
        <p className="rounded-2xl border border-destructive/50 px-3 py-2 text-sm text-destructive">
          {message}
        </p>
      ) : null}
    </div>
  );
}

export { FormError };
