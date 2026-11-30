import { readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Button } from "@/components/ui/button";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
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

describe("Combobox", () => {
  const people = ["Nowak Ewa", "Wiśniewski Kuba", "Zając Ola"];

  function combobox(props: Partial<React.ComponentProps<typeof Combobox>> = {}) {
    return render(
      <Combobox items={people} {...props}>
        <label htmlFor="person">Wyszukaj członka</label>
        <ComboboxInput id="person" placeholder="Nazwisko lub imię" />
        <ComboboxContent>
          <ComboboxEmpty>Nie znaleziono członka.</ComboboxEmpty>
          <ComboboxList>
            {(item: string) => (
              <ComboboxItem key={item} value={item} disabled={item === "Zając Ola"}>
                {item}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>,
    );
  }

  it("is a labelled text field that announces a list it controls with the keyboard", () => {
    const html = combobox();

    expect(html).toContain('for="person"');
    // ARIA 1.2 combobox: arrow keys move through the list, Enter chooses, Escape closes.
    expect(html).toMatch(/<input[^>]*role="combobox"[^>]*id="person"/);
    expect(html).toMatch(/<input[^>]*aria-autocomplete="list"/);
    expect(html).toMatch(/<input[^>]*aria-expanded="false"/);
    expect(html).toMatch(/<input[^>]*placeholder="Nazwisko lub imię"/);
    expect(html).toMatch(/<input[^>]*autoComplete="off"/i);
  });

  it("lists its items as options, a disabled one marked for assistive technology", () => {
    // `inline` renders the list without the portal, which needs a browser.
    const html = render(
      <Combobox items={people} inline open>
        <ComboboxInput aria-label="Wyszukaj członka" />
        <ComboboxList>
          {(item: string) => (
            <ComboboxItem key={item} value={item} disabled={item === "Zając Ola"}>
              {item}
            </ComboboxItem>
          )}
        </ComboboxList>
      </Combobox>,
    );

    expect(html).toMatch(/role="listbox"/);
    expect([...html.matchAll(/role="option"[^>]*>([^<]*)</g)].map((match) => match[1])).toEqual(
      people,
    );
    expect(html).toMatch(/data-disabled="" role="option" aria-disabled="true"[^>]*>Zając Ola</);
  });

  it("shows the empty text in a polite status region when nothing matches", () => {
    const empty = (inputValue: string) =>
      render(
        <Combobox items={people} inline open inputValue={inputValue}>
          <ComboboxInput aria-label="Wyszukaj członka" />
          <ComboboxEmpty>Nie znaleziono członka.</ComboboxEmpty>
          <ComboboxList>
            {(item: string) => (
              <ComboboxItem key={item} value={item}>
                {item}
              </ComboboxItem>
            )}
          </ComboboxList>
        </Combobox>,
      );

    expect(empty("zzz")).toMatch(/role="status" aria-live="polite"[^>]*>Nie znaleziono członka\.</);
    expect(empty("")).toMatch(/role="status" aria-live="polite"[^>]*><\/div>/);
  });

  it("imports no package beyond Base UI and cn, so it adds no dependency", () => {
    const source = readFileSync(path.join(import.meta.dirname, "combobox.tsx"), "utf8");
    const imports = [...source.matchAll(/from "([^"]+)"/g)].map((match) => match[1]);
    const manifest = JSON.parse(
      readFileSync(path.join(import.meta.dirname, "../../../package.json"), "utf8"),
    ) as { dependencies: Record<string, string> };

    expect(imports.sort()).toEqual(["@base-ui/react/combobox", "cn"]);
    expect(Object.keys(manifest.dependencies)).toEqual(
      expect.arrayContaining(["@base-ui/react", "cn"]),
    );
  });
});
