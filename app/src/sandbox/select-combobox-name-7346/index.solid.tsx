import * as Ariakit from "@ariakit/solid";
import { createSignal } from "solid-js";

function Notes() {
  const [attachments, setAttachments] = createSignal(0);

  return (
    <>
      <label>
        Note
        <input value="" />
      </label>
      <Ariakit.Button onClick={() => setAttachments((count) => count + 1)}>
        Add attachment
      </Ariakit.Button>
      <output aria-label="Attachments">Attachments: {attachments()}</output>
    </>
  );
}

interface FieldProps {
  combobox?: boolean;
  initiallyNamed?: boolean;
}

function Field({ combobox = false, initiallyNamed = false }: FieldProps) {
  const select = Ariakit.createSelectStore({ defaultValue: "Apple" });
  const comboboxStore = Ariakit.createComboboxStore({
    defaultSelectedValue: "Apple",
  });
  const [included, setIncluded] = createSignal(initiallyNamed);
  const [fieldName, setFieldName] = createSignal("fruit");
  const [submitted, setSubmitted] = createSignal("Not submitted");
  const label = `${combobox ? "Combobox" : "Select"} ${initiallyNamed ? "named" : "unnamed"}`;
  const name = () => (included() ? fieldName() : undefined);
  const popupProps = {
    "aria-label": label,
    role: "dialog" as const,
    portal: true,
    modal: false,
    hideOnInteractOutside: false,
    // Portal events still bubble through the trigger in the component tree.
    onClick: (event: MouseEvent) => event.stopPropagation(),
    style: { background: "white", padding: "16px", border: "1px solid" },
  };

  return (
    <form
      aria-label={label}
      style={{
        margin: "24px",
        display: "flex",
        gap: "12px",
        "align-items": "center",
      }}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const fruit = data.get(fieldName());
        setSubmitted(typeof fruit === "string" ? fruit : "Omitted");
      }}
    >
      <label>
        <input
          type="checkbox"
          aria-label={`Include ${label}`}
          checked={included()}
          onChange={(event) => setIncluded(event.currentTarget.checked)}
        />
        Include {label}
      </label>
      {combobox ? (
        <Ariakit.ComboboxProvider store={comboboxStore}>
          <Ariakit.ComboboxSelect name={name()} aria-label={label}>
            <Ariakit.ComboboxSelectedValue />
            {/* The portal keeps the popup outside the button in the DOM,
            while its state belongs to the select's rendered subtree. */}
            <Ariakit.ComboboxPopover store={comboboxStore} {...popupProps}>
              <Ariakit.ComboboxList>
                <Ariakit.ComboboxItem value="Apple" />
                <Ariakit.ComboboxItem value="Orange" />
              </Ariakit.ComboboxList>
              <Notes />
            </Ariakit.ComboboxPopover>
          </Ariakit.ComboboxSelect>
        </Ariakit.ComboboxProvider>
      ) : (
        <Ariakit.SelectProvider store={select}>
          <Ariakit.Select name={name()} aria-label={label}>
            <Ariakit.SelectValue />
            <Ariakit.SelectPopover store={select} {...popupProps}>
              <Ariakit.SelectList>
                <Ariakit.SelectItem value="Apple" />
                <Ariakit.SelectItem value="Orange" />
              </Ariakit.SelectList>
              <Notes />
            </Ariakit.SelectPopover>
          </Ariakit.Select>
        </Ariakit.SelectProvider>
      )}
      <Ariakit.Button onClick={() => setFieldName("produce")}>
        Rename {label}
      </Ariakit.Button>
      <Ariakit.Button type="submit">Submit {label}</Ariakit.Button>
      <output aria-label={`${label} submission`}>{submitted()}</output>
    </form>
  );
}

export default function Example() {
  return (
    <div>
      <Field />
      <Field initiallyNamed />
      <Field combobox />
      <Field combobox initiallyNamed />
    </div>
  );
}
