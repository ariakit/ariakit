import * as Ariakit from "@ariakit/solid";
import { createSignal, omit } from "solid-js";
import "./style.css";

const tools = ["Tool 1", "Tool 2", "Tool 3"];

interface TooltipButtonOptions {
  tooltip: string;
}

function TooltipButton(props: Ariakit.ButtonProps & TooltipButtonOptions) {
  const buttonProps = omit(props, "tooltip");

  return (
    <Ariakit.TooltipProvider>
      <Ariakit.Tooltip class="tooltip">{props.tooltip}</Ariakit.Tooltip>
      <Ariakit.TooltipAnchor<typeof Ariakit.Button<"button">>
        {...buttonProps}
        render={(attrs) => <Ariakit.Button {...attrs} />}
      />
    </Ariakit.TooltipProvider>
  );
}

function ToolbarButton(props: Ariakit.ButtonProps) {
  return (
    <Ariakit.ToolbarItem<typeof Ariakit.Button<"button">>
      {...props}
      render={(attrs) => <Ariakit.Button {...attrs} />}
    />
  );
}

function IndependentTooltipToolbar() {
  const label = "Independent tooltips";

  return (
    <section>
      <h2>{label}</h2>
      <Ariakit.ToolbarProvider>
        <Ariakit.Toolbar aria-label={label} class="toolbar">
          {tools.map((tool) => (
            <Ariakit.ToolbarItem<typeof Ariakit.Button<"button">>
              class="toolbar-item"
              render={(props) => (
                <TooltipButton {...props} tooltip={`${label}: ${tool}`} />
              )}
            >
              {tool}
            </Ariakit.ToolbarItem>
          ))}
        </Ariakit.Toolbar>
      </Ariakit.ToolbarProvider>
    </section>
  );
}

function SharedTooltip() {
  const store = Ariakit.useTooltipContext();
  const anchorElement = Ariakit.useStoreState(store, "anchorElement");

  return (
    <Ariakit.Tooltip class="tooltip" portal={false}>
      {anchorElement()?.dataset.tooltip}
    </Ariakit.Tooltip>
  );
}

function SharedTooltipToolbar() {
  const label = "Shared tooltip";

  return (
    <section>
      <h2>{label}</h2>
      <Ariakit.TooltipProvider>
        <Ariakit.ToolbarProvider>
          <Ariakit.Toolbar aria-label={label} class="toolbar">
            {tools.map((tool) => (
              <Ariakit.TooltipAnchor<typeof ToolbarButton>
                data-tooltip={`${label}: ${tool}`}
                render={(props) => (
                  <ToolbarButton {...props} class="toolbar-item" />
                )}
              >
                {tool}
              </Ariakit.TooltipAnchor>
            ))}
          </Ariakit.Toolbar>
        </Ariakit.ToolbarProvider>
        <SharedTooltip />
      </Ariakit.TooltipProvider>
    </section>
  );
}

function ToolbarWithoutTooltips() {
  const label = "No tooltips";

  return (
    <section>
      <h2>{label}</h2>
      <Ariakit.ToolbarProvider>
        <Ariakit.Toolbar aria-label={label} class="toolbar">
          {tools.map((tool) => (
            <ToolbarButton class="toolbar-item">{tool}</ToolbarButton>
          ))}
        </Ariakit.Toolbar>
      </Ariakit.ToolbarProvider>
    </section>
  );
}

const files = Array.from({ length: 200 }, (_, index) => `File ${index + 1}`);

function FileList() {
  const label = "Files";
  const [showFiles, setShowFiles] = createSignal(false);

  return (
    <section>
      <h2>{label}</h2>
      <Ariakit.Button class="toolbar-item" onClick={() => setShowFiles(true)}>
        Show files
      </Ariakit.Button>
      {showFiles() && (
        <ul aria-label={label}>
          {files.map((file) => (
            <li>
              {file}
              <TooltipButton
                tooltip={`Download ${file}`}
                aria-label={`Download ${file}`}
              >
                ⤓
              </TooltipButton>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function Example() {
  return (
    <main class="root">
      <h1>Tooltip performance</h1>
      <IndependentTooltipToolbar />
      <SharedTooltipToolbar />
      <ToolbarWithoutTooltips />
      <FileList />
    </main>
  );
}
