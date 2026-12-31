import {
  Menu,
  MenuButton,
  MenuItem,
  MenuProvider,
  Tooltip,
  TooltipAnchor,
  TooltipProvider,
  VisuallyHidden,
} from "@ariakit/solid";
import { createSignal } from "solid-js";

export default function Example() {
  const [unmountPortal, setUnmountPortal] = createSignal(false);
  const [unmountModal, setUnmountModal] = createSignal(false);
  const [timeout, setTimeout] = createSignal(0);

  return (
    <>
      <label>
        Timeout
        <br />
        <input
          type="text"
          value={timeout()}
          onInput={(e) =>
            setTimeout(Number.parseInt(e.currentTarget.value, 10) || 0)
          }
        />
      </label>
      <MenuProvider>
        <TooltipProvider timeout={timeout()}>
          <TooltipAnchor
            class="button"
            render={(props) => <MenuButton<"div"> {...props} />}
          >
            default
          </TooltipAnchor>
          <Tooltip class="tooltip">default</Tooltip>
        </TooltipProvider>
        <Menu class="menu">
          <MenuItem class="menu-item">default</MenuItem>
        </Menu>
      </MenuProvider>

      <MenuProvider>
        <TooltipProvider timeout={timeout()}>
          <TooltipAnchor
            class="button"
            render={(props) => <MenuButton<"div"> {...props} />}
          >
            portal
          </TooltipAnchor>
          <Tooltip class="tooltip">portal</Tooltip>
        </TooltipProvider>
        <Menu portal class="menu">
          <MenuItem class="menu-item">portal</MenuItem>
        </Menu>
      </MenuProvider>

      <MenuProvider>
        <TooltipProvider timeout={timeout()}>
          <TooltipAnchor
            class="button"
            render={(props) => <MenuButton<"div"> {...props} />}
          >
            modal
          </TooltipAnchor>
          <Tooltip class="tooltip">modal</Tooltip>
        </TooltipProvider>
        <Menu modal class="menu">
          <MenuItem class="menu-item">modal</MenuItem>
        </Menu>
      </MenuProvider>

      <MenuProvider open={unmountPortal()} setOpen={setUnmountPortal}>
        <TooltipProvider timeout={timeout()}>
          <TooltipAnchor
            class="button"
            render={(props) => <MenuButton<"div"> {...props} />}
          >
            unmount portal
          </TooltipAnchor>
          <Tooltip class="tooltip">unmount portal</Tooltip>
        </TooltipProvider>
        <Menu portal unmountOnHide class="menu">
          <MenuItem class="menu-item">unmount portal</MenuItem>
        </Menu>
      </MenuProvider>

      <MenuProvider open={unmountModal()} setOpen={setUnmountModal}>
        <TooltipProvider timeout={timeout()}>
          <TooltipAnchor
            class="button"
            render={(props) => <MenuButton<"div"> {...props} />}
          >
            unmount modal
          </TooltipAnchor>
          <Tooltip class="tooltip">unmount modal</Tooltip>
        </TooltipProvider>
        <Menu modal unmountOnHide class="menu">
          <MenuItem class="menu-item">unmount modal</MenuItem>
        </Menu>
      </MenuProvider>

      <MenuProvider>
        <TooltipProvider timeout={timeout()}>
          <TooltipAnchor render={(props) => <MenuButton<"div"> {...props} />}>
            <VisuallyHidden>Accessibility Shortcuts</VisuallyHidden>
            <span aria-hidden="true">◉</span>
          </TooltipAnchor>
          <Tooltip>Accessibility Shortcuts</Tooltip>
        </TooltipProvider>
        <Menu gutter={4}>
          <MenuItem>VoiceOver</MenuItem>
          <MenuItem>Zoom</MenuItem>
          <MenuItem>Invert Colours</MenuItem>
        </Menu>
      </MenuProvider>
    </>
  );
}
