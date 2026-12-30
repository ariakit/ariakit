import * as Ariakit from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { createSignal } from "solid-js";
import { styles } from "../styles.solid.ts";

function MenubarContents() {
  return <button type="button">Action</button>;
}

function EditorMenus() {
  const toolbar = Ariakit.createMenubarStore({ rtl: true });
  const sidebar = Ariakit.createMenubarStore({ orientation: "vertical" });
  const [vertical, setVertical] = createSignal(false);
  const [loop, setLoop] = createSignal(true);
  return (
    <Ariakit.MenubarProvider store={vertical() ? sidebar : toolbar}>
      <label>
        <input
          type="checkbox"
          checked={loop()}
          onChange={() => setLoop(!loop())}
        />
        Wrap navigation
      </label>
      <Ariakit.Button {...styles(button)} onClick={() => setVertical(true)}>
        Move to sidebar
      </Ariakit.Button>
      <Ariakit.Menubar
        aria-label="Editor"
        dir={vertical() ? "ltr" : "rtl"}
        class={vertical() ? "grid gap-2" : "flex gap-2"}
        focusLoop={loop()}
      >
        <Ariakit.CompositeItem role="menuitem" {...styles(button)}>
          File
        </Ariakit.CompositeItem>
        <Ariakit.Menubar aria-label="Formatting" class="flex gap-2" dir="ltr">
          <Ariakit.CompositeItem role="menuitem" {...styles(button)}>
            Bold
          </Ariakit.CompositeItem>
          <Ariakit.CompositeItem role="menuitem" {...styles(button)}>
            Italic
          </Ariakit.CompositeItem>
        </Ariakit.Menubar>
        <Ariakit.CompositeItem role="menuitem" {...styles(button)}>
          Edit
        </Ariakit.CompositeItem>
      </Ariakit.Menubar>
    </Ariakit.MenubarProvider>
  );
}

export default function Example() {
  return (
    <div style={{ display: "grid", gap: "16px" }}>
      <Ariakit.Menubar aria-label="Default menubar">
        <MenubarContents />
      </Ariakit.Menubar>
      <Ariakit.Menubar aria-label="Vertical menubar" orientation="vertical">
        <MenubarContents />
      </Ariakit.Menubar>
      <Ariakit.Menubar aria-label="Both menubar" orientation="both">
        <MenubarContents />
      </Ariakit.Menubar>
      <Ariakit.Menubar
        aria-label="Composite false menubar"
        composite={false}
        orientation="vertical"
      >
        <MenubarContents />
      </Ariakit.Menubar>
      <EditorMenus />
    </div>
  );
}
