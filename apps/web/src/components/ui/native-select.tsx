// A native `<select>` styled like `Input` (#17, the settle form's year lists; the Member
// picker became a searchable combobox in #87).
// Not added with `npx shadcn add native-select`: that component draws its chevron with
// `lucide-react`, a new dependency. The browser's own arrow is kept instead, and the
// classes are `Input`'s, so focus, invalid and disabled states match the other fields.
import { cn } from "cn";

function NativeSelect({ className, ...props }: React.ComponentProps<"select">) {
  return (
    <select
      data-slot="native-select"
      className={cn(
        "h-11 w-full min-w-0 rounded-lg border border-input bg-card lg:h-10 px-3 py-1 text-base transition-[color,box-shadow,background-color] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
        className,
      )}
      {...props}
    />
  );
}

export { NativeSelect };
