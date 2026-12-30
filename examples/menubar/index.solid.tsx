import { Menubar } from "@ariakit/solid";
import {
  Menu,
  MenuButton,
  MenuItem,
  MenuProvider,
  MenuSeparator,
} from "./menu.solid.tsx";
import "./style.css";

export default function Example() {
  return (
    <Menubar class="menubar">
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
    </Menubar>
  );
}
