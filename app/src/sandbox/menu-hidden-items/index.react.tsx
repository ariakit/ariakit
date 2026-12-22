import * as ak from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import { option } from "@ariakit/ui/styles/option";
import { popover, popoverDisclosure } from "@ariakit/ui/styles/popover";
import { useEffect, useRef, useState } from "react";

function RecentFilesMenu() {
  const [files, setFiles] = useState(["Budget", "Notes"]);
  return (
    <>
      <ak.MenuProvider>
        <ak.MenuButton {...popoverDisclosure.jsx()}>Recent files</ak.MenuButton>
        <ak.Menu gutter={4} {...popover.jsx({ className: "text-sm" })}>
          {files.map((file) => (
            <ak.MenuItem key={file} {...option.jsx()}>
              {file}
            </ak.MenuItem>
          ))}
        </ak.Menu>
      </ak.MenuProvider>
      <ak.Button
        {...button.jsx()}
        onClick={() => setFiles(["Agenda", ...files.slice(0, -1)])}
      >
        Open another file
      </ak.Button>
    </>
  );
}

// Download becomes a link, and Share becomes enabled, when the menu is closed.
function ExportMenu() {
  const [url, setUrl] = useState("");
  return (
    <ak.MenuProvider>
      <ak.MenuButton {...popoverDisclosure.jsx()}>Export</ak.MenuButton>
      <ak.Menu gutter={4} {...popover.jsx({ className: "text-sm" })}>
        <ak.MenuItem
          {...option.jsx()}
          onClick={() => setTimeout(() => setUrl("#report"), 50)}
        >
          Create file
        </ak.MenuItem>
        <ak.MenuItem
          {...option.jsx()}
          render={url ? <a href={url} /> : undefined}
        >
          Download
        </ak.MenuItem>
        <ak.MenuItem {...option.jsx()} render={<ak.Button disabled={!url} />}>
          Share
        </ak.MenuItem>
      </ak.Menu>
    </ak.MenuProvider>
  );
}

interface AccountListsProps {
  menu: ak.MenuStore;
  label: string;
  /** Whether the visible list is in the page while the menu is closed. */
  inline?: boolean;
}

// Two lists in the same menu. Only one of them is visible at a time.
function AccountLists({ menu, label, inline }: AccountListsProps) {
  const [showLanguages, setShowLanguages] = useState(false);
  const backRef = useRef<HTMLDivElement>(null);
  // `false` keeps the list visible while the menu is closed.
  const hiddenByDefault = inline ? false : undefined;

  useEffect(() => {
    if (!showLanguages) return;
    backRef.current?.focus();
  }, [showLanguages]);

  return (
    <>
      <ak.MenuList
        store={menu}
        aria-label={label}
        hidden={showLanguages || hiddenByDefault}
      >
        <ak.MenuItem {...option.jsx()}>Profile</ak.MenuItem>
        <ak.MenuItem
          {...option.jsx()}
          hideOnClick={false}
          onClick={() => setShowLanguages(true)}
        >
          Language
        </ak.MenuItem>
      </ak.MenuList>
      <ak.MenuList
        store={menu}
        aria-label={`${label} language`}
        hidden={!showLanguages || hiddenByDefault}
      >
        <ak.MenuItem
          {...option.jsx()}
          ref={backRef}
          hideOnClick={false}
          onClick={() => setShowLanguages(false)}
        >
          Back
        </ak.MenuItem>
        <ak.MenuItem {...option.jsx()}>English</ak.MenuItem>
        <ak.MenuItem {...option.jsx()}>Spanish</ak.MenuItem>
      </ak.MenuList>
    </>
  );
}

function AccountMenu() {
  const menu = ak.useMenuStore();
  return (
    <>
      <ak.MenuButton store={menu} {...popoverDisclosure.jsx()}>
        Account
      </ak.MenuButton>
      <ak.Popover
        store={menu}
        gutter={4}
        {...popover.jsx({ className: "text-sm" })}
      >
        <AccountLists menu={menu} label="Account" />
      </ak.Popover>
    </>
  );
}

function AccountPanel() {
  const menu = ak.useMenuStore();
  return (
    <div className="text-sm">
      <AccountLists menu={menu} label="Panel" inline />
    </div>
  );
}

// Menu items that are in the page while they are hidden.
export default function Example() {
  return (
    <div className="flex items-start gap-2 p-4">
      <RecentFilesMenu />
      <ExportMenu />
      <AccountMenu />
      <AccountPanel />
    </div>
  );
}
