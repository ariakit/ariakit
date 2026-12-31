import * as Ariakit from "@ariakit/solid";
import { useTab } from "@ariakit/solid-components/tab/tab";
import { button } from "@ariakit/ui/styles/button";
import type { ComponentProps } from "@solidjs/web";
import { createSignal } from "solid-js";
import { styles } from "../styles.solid.ts";

function CustomButton(props: ComponentProps<"button">) {
  return <button {...props} />;
}

function HookTab() {
  const props = useTab<"div">();
  return <Ariakit.Role {...props}>Hook tab</Ariakit.Role>;
}

function DisabledLink() {
  const [accessible, setAccessible] = createSignal(false);
  const [opened, setOpened] = createSignal(false);

  return (
    <div>
      <Ariakit.Button {...styles(button)} onClick={() => setAccessible(true)}>
        Include unavailable links
      </Ariakit.Button>
      <Ariakit.Button<"a">
        disabled
        accessibleWhenDisabled={accessible()}
        tabindex={0}
        render={(props) => <a {...props} href="#billing" />}
        onClick={() => setOpened(true)}
      >
        Billing
      </Ariakit.Button>
      {opened() && <p>Billing details</p>}
    </div>
  );
}

function SubmitFocusFixture() {
  const [focusable, setFocusable] = createSignal(true);

  return (
    <Ariakit.Button
      focusable={focusable()}
      type="submit"
      onKeyDown={(event) => {
        if (event.key === "f") {
          setFocusable(false);
        }
      }}
    >
      Submit focus target
    </Ariakit.Button>
  );
}

export default function Example() {
  const [focusable, setFocusable] = createSignal(true);

  return (
    <div>
      <Ariakit.TabProvider>
        <Ariakit.TabList aria-label="Types">
          <Ariakit.Tab>Default tab</Ariakit.Tab>
          <Ariakit.Tab render={(props) => <button {...props} type="submit" />}>
            Submit tab
          </Ariakit.Tab>
          <Ariakit.Tab
            render={(props) => <CustomButton {...props} type="reset" />}
          >
            Reset tab
          </Ariakit.Tab>
          <Ariakit.Tab<"div"> render={(props) => <div {...props} />}>
            Div tab
          </Ariakit.Tab>
          <Ariakit.Tab render={(props) => <button {...props} />}>
            Button tab
          </Ariakit.Tab>
          <HookTab />
        </Ariakit.TabList>
        <Ariakit.Command<"input">
          aria-label="Input command"
          render={(props) => (
            <input {...props} type="submit" value="Input command" />
          )}
        />
        <Ariakit.Command>Default command</Ariakit.Command>
        <Ariakit.Button>Default button</Ariakit.Button>
        <Ariakit.Button type="submit">Submit button</Ariakit.Button>
        <Ariakit.Button
          render={(props) => <CustomButton {...props} type="reset" />}
        >
          Reset button
        </Ariakit.Button>
        <Ariakit.Button<"div"> render={(props) => <div {...props} />}>
          Div button
        </Ariakit.Button>
        <Ariakit.Button<"a">
          render={(props) => <a {...props} href="#button-link" />}
        >
          Link button
        </Ariakit.Button>
        <Ariakit.Toolbar>
          <Ariakit.ToolbarItem>Toolbar item</Ariakit.ToolbarItem>
        </Ariakit.Toolbar>
      </Ariakit.TabProvider>
      <Ariakit.MenuProvider>
        <Ariakit.MenuButton>Root menu</Ariakit.MenuButton>
        <Ariakit.Menu alwaysVisible>
          <Ariakit.MenuProvider>
            <Ariakit.MenuButton>Nested menu</Ariakit.MenuButton>
          </Ariakit.MenuProvider>
        </Ariakit.Menu>
      </Ariakit.MenuProvider>
      <button type="button" onClick={() => setFocusable((value) => !value)}>
        Toggle focusable
      </button>
      <div>
        <Ariakit.Focusable
          focusable={focusable()}
          render={(props) => <div {...props} />}
        >
          Focusable div
        </Ariakit.Focusable>
        <Ariakit.Focusable<"a">
          disabled
          render={(props) => <a {...props} href="#disabled-anchor" />}
        >
          Disabled anchor
        </Ariakit.Focusable>
        <Ariakit.Focusable<"button">
          disabled
          render={(props) => <button {...props} />}
        >
          Disabled button
        </Ariakit.Focusable>
      </div>
      <SubmitFocusFixture />
      <DisabledLink />
    </div>
  );
}
