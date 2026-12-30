import * as Ariakit from "@ariakit/solid";
import type { JSX } from "@solidjs/web";
import { createSignal } from "solid-js";

const sectionStyle = {
  display: "grid",
  gap: "8px",
  padding: "16px",
  border: "1px solid hsl(0 0% 80%)",
  "border-radius": "8px",
} satisfies JSX.CSSProperties;

const regionStyle = {
  display: "flex",
  gap: "8px",
  "align-items": "center",
} satisfies JSX.CSSProperties;

export default function Example() {
  const [multipleEnabled, setMultipleEnabled] = createSignal(false);
  const [singleEnabled, setSingleEnabled] = createSignal(false);
  const [emptyEnabled, setEmptyEnabled] = createSignal(false);

  return (
    <div style={{ display: "grid", gap: "16px" }}>
      <section style={sectionStyle}>
        <button>Before multiple</button>
        <Ariakit.FocusTrapRegion
          aria-label="Multiple focus trap"
          enabled={multipleEnabled()}
          style={regionStyle}
        >
          <label>
            <input
              checked={multipleEnabled()}
              onChange={(event) =>
                setMultipleEnabled(event.currentTarget.checked)
              }
              // WebKit focuses the clicked checkbox only when explicitly
              // tabbable.
              tabindex={0}
              type="checkbox"
            />{" "}
            Trap multiple
          </label>
          <Ariakit.Button>Button 1</Ariakit.Button>
          <Ariakit.Button>Button 2</Ariakit.Button>
          <label>
            Multi input
            <input />
          </label>
        </Ariakit.FocusTrapRegion>
        <button>After multiple</button>
      </section>

      <section style={sectionStyle}>
        <label>
          <input
            checked={singleEnabled()}
            onChange={(event) => setSingleEnabled(event.currentTarget.checked)}
            type="checkbox"
          />{" "}
          Enable single trap
        </label>
        <button>Before single</button>
        <Ariakit.FocusTrapRegion
          aria-label="Single focus trap"
          enabled={singleEnabled()}
          style={regionStyle}
        >
          <Ariakit.Button>Single button</Ariakit.Button>
        </Ariakit.FocusTrapRegion>
        <button>After single</button>
      </section>

      <section style={sectionStyle}>
        <label>
          <input
            checked={emptyEnabled()}
            onChange={(event) => setEmptyEnabled(event.currentTarget.checked)}
            type="checkbox"
          />{" "}
          Enable empty trap
        </label>
        <button>Before empty</button>
        <Ariakit.FocusTrapRegion
          aria-label="Empty focus trap"
          enabled={emptyEnabled()}
          role="region"
          style={regionStyle}
          tabindex={-1}
        >
          <Ariakit.Button disabled>Disabled button</Ariakit.Button>
        </Ariakit.FocusTrapRegion>
        <button>After empty</button>
      </section>
    </div>
  );
}
