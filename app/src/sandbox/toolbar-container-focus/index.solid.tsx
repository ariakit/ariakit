import * as Ariakit from "@ariakit/solid";
import "./style.css";

export default function Example() {
  return (
    <div class="wrapper">
      <button type="button">Before empty toolbar</button>
      <Ariakit.Toolbar aria-label="Empty text formatting" class="toolbar">
        <Ariakit.ToolbarContainer
          aria-label="Empty font family"
          class="toolbar-container"
          role="group"
        >
          <label class="field">
            <span>Empty font family</span>
            <input />
          </label>
        </Ariakit.ToolbarContainer>
        <Ariakit.ToolbarItem class="button">Apply empty</Ariakit.ToolbarItem>
      </Ariakit.Toolbar>
      <button type="button">Before filled toolbar</button>
      <Ariakit.Toolbar aria-label="Text formatting" class="toolbar">
        <Ariakit.ToolbarContainer
          aria-label="Font family"
          class="toolbar-container"
          role="group"
        >
          <label class="field">
            <span>Font family</span>
            <input value="Inter" />
          </label>
        </Ariakit.ToolbarContainer>
        <Ariakit.ToolbarItem<"input">
          class="input"
          render={(props) => (
            <input {...props} aria-label="Text size" value="Medium" />
          )}
        />
        <Ariakit.ToolbarItem class="button">Apply</Ariakit.ToolbarItem>
      </Ariakit.Toolbar>
      <Ariakit.Toolbar aria-label="IME formatting" class="toolbar">
        <Ariakit.ToolbarContainer
          aria-label="IME field"
          class="toolbar-container"
          role="group"
        >
          <label class="field">
            <span>Message</span>
            <input
              ref={(input) => {
                input.value = "Draft";
              }}
            />
          </label>
        </Ariakit.ToolbarContainer>
        <Ariakit.ToolbarItem class="button">Apply message</Ariakit.ToolbarItem>
      </Ariakit.Toolbar>
      <Ariakit.Toolbar
        aria-label="Vertical formatting"
        class="toolbar vertical"
        orientation="vertical"
      >
        <Ariakit.ToolbarItem class="button">Move up</Ariakit.ToolbarItem>
        <Ariakit.ToolbarItem class="button">Move down</Ariakit.ToolbarItem>
        <Ariakit.ToolbarItem class="button">Reset</Ariakit.ToolbarItem>
      </Ariakit.Toolbar>
    </div>
  );
}
