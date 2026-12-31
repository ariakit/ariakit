import * as Ariakit from "@ariakit/solid";
import { createSignal } from "solid-js";

const fruits = ["Apple", "Banana", "Grape", "Orange"];

export default function Example() {
  const [controlledValues, setControlledValues] = createSignal(["Banana"]);
  const [parentValues, setParentValues] = createSignal(["Orange"]);

  const [controlledValue, setControlledValue] = createSignal("Banana");
  const [parentValue, setParentValue] = createSignal("Orange");

  const isChecked = (currentValue: string | string[], value: string) => {
    if (Array.isArray(currentValue)) {
      return currentValue.includes(value);
    }
    return currentValue === value;
  };

  const onChange = (setValue: typeof setControlledValue) => (event: Event) => {
    const element = event.target as HTMLInputElement;
    const { value, checked } = element;
    if (!value) return;
    if (value === "Apple") return;
    setValue((prev) => {
      if (checked) {
        return value;
      }
      return prev === value ? "" : prev;
    });
  };

  const onArrayChange =
    (setValue: typeof setControlledValues) => (event: Event) => {
      const element = event.target as HTMLInputElement;
      const { value, checked } = element;
      if (!value) return;
      if (value === "Apple") return;

      if (checked) {
        setValue((prev) => [...prev, value]);
        return;
      }

      setValue((prev) => prev.filter((v) => v !== value));
    };

  return (
    <div class="wrapper">
      <Ariakit.MenuProvider setValues={(values) => console.log(values)}>
        <Ariakit.MenuButton class="button">
          Menu
          <Ariakit.MenuButtonArrow />
        </Ariakit.MenuButton>
        <button
          type="button"
          class="button"
          onClick={() => setControlledValue("")}
        >
          Reset radioControlled
        </button>
        <span hidden data-radio-controlled-value>
          {controlledValue()}
        </span>
        <Ariakit.Menu gutter={8} class="menu">
          {fruits.map((value) => (
            <Ariakit.MenuItemCheckbox
              name="checkboxControlled"
              value={value}
              class="menu-item"
              checked={isChecked(controlledValues(), value)}
              onChange={onArrayChange(setControlledValues)}
              disabled={value === "Grape"}
            >
              <Ariakit.MenuItemCheck />
              {value} (checkboxControlled)
            </Ariakit.MenuItemCheckbox>
          ))}

          <Ariakit.MenuSeparator class="separator" />

          {fruits.map((value) => (
            <Ariakit.MenuItemCheckbox
              name="checkboxUncontrolled"
              value={value}
              class="menu-item"
              defaultChecked={value === "Banana" || value === "Grape"}
              disabled={value === "Grape"}
            >
              <Ariakit.MenuItemCheck />
              {value} (checkboxUncontrolled)
            </Ariakit.MenuItemCheckbox>
          ))}

          <Ariakit.MenuSeparator class="separator" />

          <div onClick={onArrayChange(setParentValues)}>
            {fruits.map((value) => (
              <Ariakit.MenuItemCheckbox
                name="checkboxParent"
                value={value}
                class="menu-item"
                checked={isChecked(parentValues(), value)}
                disabled={value === "Grape"}
              >
                <Ariakit.MenuItemCheck />
                {value} (checkboxParent)
              </Ariakit.MenuItemCheckbox>
            ))}
          </div>

          <Ariakit.MenuSeparator class="separator" />

          {fruits.map((value) => (
            <Ariakit.MenuItemRadio
              name="radioControlled"
              value={value}
              class="menu-item"
              checked={isChecked(controlledValue(), value)}
              onChange={onChange(setControlledValue)}
              disabled={value === "Grape"}
            >
              <Ariakit.MenuItemCheck />
              {value} (radioControlled)
            </Ariakit.MenuItemRadio>
          ))}

          <Ariakit.MenuSeparator class="separator" />

          {fruits.map((value) => (
            <Ariakit.MenuItemRadio
              name="radioUncontrolled"
              value={value}
              class="menu-item"
              defaultChecked={value === "Banana"}
              disabled={value === "Grape"}
            >
              <Ariakit.MenuItemCheck />
              {value} (radioUncontrolled)
            </Ariakit.MenuItemRadio>
          ))}

          <Ariakit.MenuSeparator class="separator" />

          <div onClick={onChange(setParentValue)}>
            {fruits.map((value) => (
              <Ariakit.MenuItemRadio
                name="radioParent"
                value={value}
                class="menu-item"
                checked={isChecked(parentValue(), value)}
                disabled={value === "Grape"}
              >
                <Ariakit.MenuItemCheck />
                {value} (radioParent)
              </Ariakit.MenuItemRadio>
            ))}
          </div>
        </Ariakit.Menu>
      </Ariakit.MenuProvider>
    </div>
  );
}
