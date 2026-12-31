import * as Ariakit from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { tooltip } from "@ariakit/ui/styles/tooltip";
import { createSignal } from "solid-js";
import { styles } from "../styles.solid.ts";

function DownloadHint() {
  const [muted, setMuted] = createSignal(false);
  const [compact, setCompact] = createSignal(false);
  const [file, setFile] = createSignal(1);

  const suppressHint = (event: Event) => {
    if (muted()) {
      event.preventDefault();
    }
  };

  return (
    <div class="flex flex-wrap items-center gap-4">
      <label>
        <input
          type="checkbox"
          checked={compact()}
          onChange={() => setCompact(!compact())}
        />
        Icons only
      </label>
      <Ariakit.Button {...styles(button)} onClick={() => setFile(file() + 1)}>
        Next file
      </Ariakit.Button>
      <label>
        <input
          type="checkbox"
          checked={muted()}
          onChange={() => setMuted(!muted())}
        />
        Hide hints
      </label>
      <Ariakit.TooltipProvider
        type={compact() ? "label" : "description"}
        showTimeout={0}
      >
        <Ariakit.TooltipAnchor<"button">
          render={(props) => <button {...props} {...styles(button)} />}
          onMouseMove={suppressHint}
          onFocusVisible={suppressHint}
        >
          {compact() ? "↓" : "Download"}
        </Ariakit.TooltipAnchor>
        <Ariakit.TooltipAnchor<"button">
          render={(props) => <button {...props} {...styles(button)} />}
          aria-label="Download a copy"
        >
          ↓
        </Ariakit.TooltipAnchor>
        <Ariakit.Tooltip id={`download-${file()}`} {...styles(tooltip)}>
          Download file {file()}
        </Ariakit.Tooltip>
      </Ariakit.TooltipProvider>
    </div>
  );
}

export default function Example() {
  return (
    <>
      <Ariakit.TooltipProvider hideTimeout={20} timeout={20}>
        <Ariakit.TooltipAnchor<"a">
          render={(props) => <a {...props} href="#tooltip" />}
        >
          Tooltip anchor
        </Ariakit.TooltipAnchor>
        <Ariakit.Tooltip>Tooltip content</Ariakit.Tooltip>
      </Ariakit.TooltipProvider>
      <button>After tooltip</button>
      <Ariakit.TooltipProvider hideTimeout={1000} timeout={20}>
        <Ariakit.TooltipAnchor<"button">
          render={(props) => <button {...props} />}
        >
          Delayed hide anchor
        </Ariakit.TooltipAnchor>
        {/* The exit transition keeps the closed tooltip mounted while the
            pointer moves, so a hide can be pending when focus reopens it. */}
        <Ariakit.Tooltip style={{ transition: "opacity 2s" }}>
          Delayed hide content
        </Ariakit.Tooltip>
      </Ariakit.TooltipProvider>
      <Ariakit.TooltipProvider hideTimeout={20} timeout={20}>
        <label for="tooltip-username">Username</label>
        <Ariakit.TooltipAnchor<"input">
          render={(props) => <input {...props} id="tooltip-username" />}
        />
        <Ariakit.Tooltip>Your public name</Ariakit.Tooltip>
      </Ariakit.TooltipProvider>
      <DownloadHint />
    </>
  );
}
