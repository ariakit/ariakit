import * as Ariakit from "@ariakit/solid";

export default function Example() {
  return (
    <Ariakit.RadioProvider>
      <Ariakit.RadioGroup aria-label="Fruits" disabled>
        <label>
          <Ariakit.Radio value="apple" />
          Apple
        </label>
        <label>
          <Ariakit.Radio disabled={false} value="orange" />
          Orange
        </label>
        <label>
          <Ariakit.Radio value="watermelon" />
          Watermelon
        </label>
        <Ariakit.Radio<"div">
          render={(props) => <div {...props} />}
          value="banana"
        >
          Banana
        </Ariakit.Radio>
      </Ariakit.RadioGroup>
    </Ariakit.RadioProvider>
  );
}
