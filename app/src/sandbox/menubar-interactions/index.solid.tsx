import * as Ariakit from "@ariakit/solid";
import { createSignal } from "solid-js";
import "./style.css";
import {
  Menu,
  MenuButton,
  MenuItem,
  MenuProvider,
  MenuSeparator,
} from "./menu.solid.tsx";

export default function Example() {
  return (
    <>
      <MenuInteractions />
      <MenuControls />
      <VerticalMenus />
    </>
  );
}

function VerticalMenus() {
  const [horizontal, setHorizontal] = createSignal(false);

  return (
    <div class="menu-controls" dir="rtl">
      <label>
        <input
          type="checkbox"
          checked={horizontal()}
          onChange={(event) => setHorizontal(event.currentTarget.checked)}
        />
        Horizontal menus
      </label>
      <Ariakit.Menubar
        aria-label="Vertical RTL menubar"
        class="menubar"
        orientation="vertical"
        rtl
      >
        {["Document", "History", "Zoom"].map((label) => (
          <Ariakit.MenuProvider
            placement="left-start"
            orientation={horizontal() ? "horizontal" : "vertical"}
          >
            <Ariakit.MenuItem
              render={(props) => <Ariakit.MenuButton<"div"> {...props} />}
            >
              {label}
            </Ariakit.MenuItem>
            <Ariakit.Menu class="menu" gutter={4}>
              <Ariakit.MenuItem class="menu-item">
                {label} settings
              </Ariakit.MenuItem>
              <Ariakit.MenuItem class="menu-item">
                {label} options
              </Ariakit.MenuItem>
            </Ariakit.Menu>
          </Ariakit.MenuProvider>
        ))}
      </Ariakit.Menubar>
    </div>
  );
}

function MenuInteractions() {
  return (
    <Ariakit.Menubar class="menubar">
      <MenuProvider>
        <MenuItem
          class="menubar-item"
          render={(props) => <MenuButton {...props} />}
        >
          File
        </MenuItem>
        <Menu>
          <MenuItem>New Tab</MenuItem>
          <MenuItem>New Window</MenuItem>
          <MenuItem>Open File</MenuItem>
          <MenuItem>Open Location</MenuItem>
          <MenuSeparator />
          <MenuItem>Close Window</MenuItem>
          <MenuItem>Close Tab</MenuItem>
          <MenuItem>Save Page As</MenuItem>
          <MenuSeparator />
          <MenuProvider>
            <MenuItem render={(props) => <MenuButton {...props} />}>
              Share
            </MenuItem>
            <Menu>
              <MenuItem>Email Link</MenuItem>
              <MenuItem>Messages</MenuItem>
              <MenuItem>Notes</MenuItem>
              <MenuItem>Reminders</MenuItem>
              <MenuItem>More...</MenuItem>
            </Menu>
          </MenuProvider>
          <MenuItem>Print</MenuItem>
        </Menu>
      </MenuProvider>
      <MenuProvider>
        <MenuItem
          class="menubar-item"
          render={(props) => <MenuButton {...props} />}
        >
          Edit
        </MenuItem>
        <Menu>
          <MenuItem>Undo</MenuItem>
          <MenuItem>Redo</MenuItem>
          <MenuSeparator />
          <MenuItem>Cut</MenuItem>
          <MenuItem>Copy</MenuItem>
          <MenuItem>Paste</MenuItem>
          <MenuItem>Paste and Match Style</MenuItem>
          <MenuItem>Delete</MenuItem>
          <MenuItem>Select All</MenuItem>
          <MenuSeparator />
          <MenuProvider>
            <MenuItem render={(props) => <MenuButton {...props} />}>
              Find
            </MenuItem>
            <Menu>
              <MenuItem>Search the Web</MenuItem>
              <MenuSeparator />
              <MenuItem>Find</MenuItem>
              <MenuItem>Find Next</MenuItem>
              <MenuItem>Find Previous</MenuItem>
              <MenuItem>Use Selection for Find</MenuItem>
              <MenuItem disabled>Jump to Selection</MenuItem>
            </Menu>
          </MenuProvider>
          <MenuProvider>
            <MenuItem render={(props) => <MenuButton {...props} />}>
              Spelling and Grammar
            </MenuItem>
            <Menu>
              <MenuItem>Show Spelling and Grammar</MenuItem>
              <MenuItem>Check Document Now</MenuItem>
            </Menu>
          </MenuProvider>
          <MenuProvider>
            <MenuItem render={(props) => <MenuButton {...props} />}>
              Substitutions
            </MenuItem>
            <Menu>
              <MenuItem>Show Substitutions</MenuItem>
            </Menu>
          </MenuProvider>
          <MenuSeparator />
          <MenuItem disabled>Start Dictation</MenuItem>
          <MenuItem>Emoji &amp; Symbols</MenuItem>
        </Menu>
      </MenuProvider>
      <MenuProvider>
        <MenuItem
          class="menubar-item"
          render={(props) => <MenuButton {...props} />}
        >
          View
        </MenuItem>
        <Menu>
          <MenuItem disabled>Stop</MenuItem>
          <MenuItem>Force Reload This Page</MenuItem>
          <MenuSeparator />
          <MenuItem>Enter Full Screen</MenuItem>
          <MenuItem disabled>Actual Size</MenuItem>
          <MenuItem>Zoom In</MenuItem>
          <MenuItem>Zoom Out</MenuItem>
          <MenuSeparator />
          <MenuItem>Cast</MenuItem>
          <MenuSeparator />
          <MenuProvider>
            <MenuItem render={(props) => <MenuButton {...props} />}>
              Developer
            </MenuItem>
            <Menu>
              <MenuItem>View Source</MenuItem>
              <MenuItem>Developer Tools</MenuItem>
              <MenuItem>Inspect Elements</MenuItem>
              <MenuItem>JavaScript Console</MenuItem>
              <MenuItem>Allow JavaScript from Apple Events</MenuItem>
            </Menu>
          </MenuProvider>
        </Menu>
      </MenuProvider>
    </Ariakit.Menubar>
  );
}

function ToolsMenu(props: Ariakit.MenuProviderProps) {
  return (
    <Ariakit.MenuProvider {...props}>
      <Ariakit.MenuItem
        render={(props) => <Ariakit.MenuButton<"div"> {...props} />}
      >
        Tools
      </Ariakit.MenuItem>
      <Ariakit.Menu class="menu" gutter={4}>
        <Ariakit.MenuItem class="menu-item">New document</Ariakit.MenuItem>
        <input aria-label="Search" value="abc" class="input" />
        <Ariakit.MenuItem<"input">
          aria-label="Rename"
          hideOnClick={false}
          render={(props) => <input {...props} value="abc" class="input" />}
        />
        <Ariakit.MenuItem hideOnClick={false}>
          <input aria-label="Nested search" value="abc" class="input" />
        </Ariakit.MenuItem>
        <a href="#help" tabindex={0}>
          Help
        </a>
        <button type="button" tabindex={0}>
          Action
        </button>
        <Ariakit.MenuProvider>
          <Ariakit.MenuItem
            render={(props) => <Ariakit.MenuButton<"div"> {...props} />}
          >
            More options
          </Ariakit.MenuItem>
          <Ariakit.Menu class="menu" gutter={4}>
            <Ariakit.MenuItem>Archive</Ariakit.MenuItem>
            <input aria-label="Filter" value="abc" class="input" />
          </Ariakit.Menu>
        </Ariakit.MenuProvider>
      </Ariakit.Menu>
    </Ariakit.MenuProvider>
  );
}

function MenuControls() {
  const [vertical, setVertical] = createSignal(false);
  const placement = () => (vertical() ? "right-start" : "bottom-start");

  return (
    <div class="menu-controls">
      <label>
        <input
          type="checkbox"
          checked={vertical()}
          onChange={(event) => setVertical(event.currentTarget.checked)}
        />
        Vertical menubar
      </label>
      <Ariakit.Menubar
        class="menubar"
        orientation={vertical() ? "vertical" : "horizontal"}
      >
        <ToolsMenu placement={placement()} />
        <Ariakit.MenuProvider placement={placement()}>
          <Ariakit.MenuItem
            render={(props) => <Ariakit.MenuButton<"div"> {...props} />}
          >
            Format
          </Ariakit.MenuItem>
          <Ariakit.Menu class="menu" gutter={4}>
            <Ariakit.MenuItem class="menu-item">
              Clear formatting
            </Ariakit.MenuItem>
          </Ariakit.Menu>
        </Ariakit.MenuProvider>
        <Ariakit.ComboboxProvider defaultValue="abc">
          <Ariakit.MenuProvider placement={placement()}>
            <Ariakit.MenuItem
              render={(props) => <Ariakit.MenuButton<"div"> {...props} />}
            >
              Insert
            </Ariakit.MenuItem>
            <Ariakit.Menu class="menu" gutter={4}>
              <Ariakit.Combobox aria-label="Search blocks" class="input" />
              <Ariakit.ComboboxList>
                <Ariakit.ComboboxItem value="Paragraph" class="menu-item" />
              </Ariakit.ComboboxList>
            </Ariakit.Menu>
          </Ariakit.MenuProvider>
        </Ariakit.ComboboxProvider>
      </Ariakit.Menubar>
    </div>
  );
}
