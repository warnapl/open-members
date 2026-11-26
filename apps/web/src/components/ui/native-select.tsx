// A native `<select>` styled like `Input` (#17, the settle form's Member and year pickers).
// Not added with `npx shadcn add native-select`: that component draws its chevron with
// `lucide-react`, a new dependency. The browser's own arrow is kept instead, and the
// classes are `Input`'s, so focus, invalid and disabled states match the other fields.
// D17: a native list keeps the browser's type-ahead, which is not search.
import { cn } from "cn";

function NativeSelect({ className, ...props }: React.ComponentProps<"select">) {
  return (
    <select
      data-slot="native-select"
      className={cn(
        "h-9 w-full min-w-0 rounded-3xl border border-transparent bg-input/50 px-3 py-1 text-base transition-[color,box-shadow,background-color] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
        className,
      )}
      {...props}
    />
  );
}

export { NativeSelect };
