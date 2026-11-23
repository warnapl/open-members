import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { FormError } from "@/components/ui/form-error";
import { Input } from "@/components/ui/input";

// Server rendering is what a visitor without JavaScript receives (progressive enhancement).
const render = (node: React.ReactNode) => renderToStaticMarkup(node);

describe("FieldError", () => {
  it("renders nothing when the field has no errors", () => {
    expect(render(<FieldError errors={undefined} />)).toBe("");
    expect(render(<FieldError errors={[]} />)).toBe("");
    expect(render(<FieldError errors={[""]} />)).toBe("");
  });

  it("shows a single error as text in an alert", () => {
    const html = render(<FieldError id="email-error" errors={["Podaj adres e-mail."]} />);

    expect(html).toContain('role="alert"');
    expect(html).toContain('id="email-error"');
    expect(html).toContain(">Podaj adres e-mail.</div>");
  });

  it("lists several errors once each", () => {
    const html = render(<FieldError errors={["Za krótkie.", "Za krótkie.", "Wymagane."]} />);

    expect(html.match(/<li>/g)).toHaveLength(2);
    expect(html).toContain("<li>Za krótkie.</li>");
    expect(html).toContain("<li>Wymagane.</li>");
  });
});

describe("FormError", () => {
  it("keeps an empty live region in the page so a later message is announced", () => {
    const html = render(<FormError id="sign-in-error" />);

    expect(html).toBe(
      '<div aria-live="polite" aria-atomic="true" data-slot="form-error" id="sign-in-error"></div>',
    );
  });

  it("shows the message as text inside the live region", () => {
    const html = render(<FormError message="Nieprawidłowy e-mail lub hasło." />);

    expect(html).toContain('aria-live="polite"');
    expect(html).toContain(">Nieprawidłowy e-mail lub hasło.</p>");
  });
});

describe("a labelled field with an error", () => {
  it("links the label to the input and the input to its error", () => {
    const html = render(
      <Field data-invalid>
        <FieldLabel htmlFor="email">E-mail</FieldLabel>
        <Input id="email" name="email" type="email" aria-invalid aria-describedby="email-error" />
        <FieldError id="email-error" errors={["Podaj poprawny adres e-mail."]} />
      </Field>,
    );

    expect(html).toContain('for="email"');
    expect(html).toMatch(/<input[^>]*id="email"/);
    expect(html).toMatch(/<input[^>]*aria-invalid="true"/);
    expect(html).toMatch(/<input[^>]*aria-describedby="email-error"/);
  });
});

describe("Button", () => {
  // Base UI's button defaults to type="button", unlike a plain <button>.
  // A form's submit button must say type="submit" or it will not submit.
  it("does not submit a form unless it is given type submit", () => {
    expect(render(<Button>Zaloguj się</Button>)).toContain('type="button"');
    expect(render(<Button type="submit">Zaloguj się</Button>)).toContain('type="submit"');
  });
});
