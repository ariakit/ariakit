import { Button } from "@ariakit/ui/components/button.ariakit.react";
import {
  Dialog,
  DialogDisclosure,
  DialogProvider,
} from "@ariakit/ui/components/dialog.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  Nav,
  NavDisclosure,
  NavDisclosureGroup,
  NavLink,
  NavList,
} from "@ariakit/ui/components/nav.ariakit.react";
import type {
  NavLinkProps,
  NavProps,
} from "@ariakit/ui/components/nav.ariakit.react";
import type { ReactNode } from "react";
import { useState } from "react";

const pages = Array.from({ length: 30 }, (_, index) => `Page ${index + 1}`);

function getHref(page: string) {
  return `#${page.toLowerCase().replaceAll(" ", "-")}`;
}

interface PagesProps extends NavProps {
  current?: string;
}

// The links set aria-current themselves, like the links of a router.
function Pages({ current, ...props }: PagesProps) {
  return (
    <Nav {...props}>
      {pages.map((page) => (
        <NavLink
          key={page}
          href={getHref(page)}
          aria-current={page === current ? "page" : undefined}
          text={page}
        />
      ))}
    </Nav>
  );
}

export function Docs() {
  const [current, setCurrent] = useState<string | undefined>("Page 28");
  const [open, setOpen] = useState(true);
  const [version, setVersion] = useState(1);
  const replace = () => {
    setVersion(version + 1);
    setCurrent("Page 2");
  };
  return (
    <div className="grid justify-items-start gap-2">
      <div className="flex gap-2">
        <Button onClick={() => setCurrent("Page 2")}>First docs</Button>
        <Button onClick={() => setCurrent("Page 25")}>Last docs</Button>
        <Button onClick={() => setCurrent("Page 24")}>Previous docs</Button>
        <Button onClick={replace}>Replace docs</Button>
        <Button onClick={() => setOpen(!open)}>Toggle docs</Button>
      </div>
      <Frame
        $border
        $p="none"
        hidden={!open}
        className="h-60 w-60 overflow-y-auto"
      >
        <Pages key={version} aria-label="Docs" current={current} />
      </Frame>
    </div>
  );
}

const sections = ["Guide", "Component", "Recipe"];

interface SectionsProps {
  label: string;
  /**
   * Whether the open section takes the height that the other sections leave,
   * and scrolls its links. Otherwise, the frame scrolls all sections.
   */
  fill?: boolean;
  /** Whether the links are in the page only while their section is open. */
  unmountOnHide?: boolean;
}

// A section opens when it gets the current link, and the last one closes.
function Sections({ label, fill, unmountOnHide }: SectionsProps) {
  const [current, setCurrent] = useState("Guide 28");
  const section = current.split(" ")[0];
  const [openSection, setOpenSection] = useState(section);
  const show = (link: string) => {
    setCurrent(link);
    setOpenSection(link.split(" ")[0]);
  };
  return (
    <div className="grid justify-items-start gap-2">
      <div className="flex gap-2">
        <Button onClick={() => show("Component 25")}>
          Last component of {label}
        </Button>
        <Button onClick={() => show("Recipe 1")}>
          First recipe of {label}
        </Button>
        <Button onClick={() => setCurrent("")}>No page of {label}</Button>
      </div>
      <Frame
        $border
        $p="none"
        className="flex h-96 w-60 flex-col overflow-y-auto"
      >
        <Nav aria-label={label} list={false} $fill={fill}>
          <NavDisclosureGroup $fill={fill}>
            {sections.map((section) => (
              <NavDisclosure
                key={section}
                open={section === openSection}
                setOpen={(open) => setOpenSection(open ? section : "")}
                button={`${section}s`}
                content={{ unmountOnHide }}
              >
                <NavList>
                  {pages.map((page) => {
                    const link = page.replace("Page", section);
                    return (
                      <NavLink
                        key={link}
                        href={getHref(link)}
                        currentUrl={getHref(current)}
                        text={link}
                      />
                    );
                  })}
                </NavList>
              </NavDisclosure>
            ))}
          </NavDisclosureGroup>
        </Nav>
      </Frame>
    </div>
  );
}

// The link becomes current only after it mounts, like a link that reads the
// address then.
function LateLink({ "aria-current": current, ...props }: NavLinkProps) {
  const [element, setElement] = useState<HTMLElement | null>(null);
  return (
    <NavLink
      {...props}
      ref={setElement}
      aria-current={element ? current : undefined}
    />
  );
}

interface ClosedSectionProps {
  section: string;
  /** Whether the links are in the page only while their section is open. */
  unmountOnHide?: boolean;
  /** Whether the button is current while the section hides the current link. */
  marked?: boolean;
  /** Whether the links become current only after they mount. */
  late?: boolean;
}

function ClosedSection({
  section,
  unmountOnHide,
  marked,
  late,
}: ClosedSectionProps) {
  const [open, setOpen] = useState(false);
  const Link = late ? LateLink : NavLink;
  const current = section === "Component" && marked && !open;
  return (
    <NavDisclosure
      open={open}
      setOpen={setOpen}
      button={{
        "aria-current": current || undefined,
        children: `${section}s`,
      }}
      content={{ unmountOnHide }}
    >
      <NavList>
        {pages.map((page) => {
          const link = page.replace("Page", section);
          return (
            <Link
              key={link}
              href={getHref(link)}
              aria-current={link === "Component 28" ? "page" : undefined}
              text={link}
            />
          );
        })}
      </NavList>
    </NavDisclosure>
  );
}

interface ClosedSectionsProps extends Omit<ClosedSectionProps, "section"> {
  label: string;
}

// The section of the current link stays closed until the person opens it.
function ClosedSections({ label, ...props }: ClosedSectionsProps) {
  return (
    <Frame $border $p="none" className="h-60 w-60 overflow-y-auto">
      <Nav aria-label={label} list={false}>
        {sections.map((section) => (
          <ClosedSection key={section} section={section} {...props} />
        ))}
      </Nav>
    </Frame>
  );
}

// One section is open at a time. The button of the section with the current
// page is current while the section is closed.
function Areas() {
  const [openArea, setOpenArea] = useState(1);
  return (
    <Frame $border $p="none" className="h-60 w-60 overflow-y-auto">
      <Nav aria-label="Areas" list={false}>
        {Array.from({ length: 14 }, (_, index) => {
          const area = index + 1;
          const open = area === openArea;
          return (
            <NavDisclosure
              key={area}
              open={open}
              setOpen={(open) => setOpenArea(open ? area : 0)}
              button={{
                "aria-current": (area === 1 && !open) || undefined,
                children: `Area ${area}`,
              }}
              content={{ unmountOnHide: true }}
            >
              <NavList>
                {pages.slice(0, 5).map((page) => (
                  <NavLink
                    key={page}
                    href={getHref(`Area ${area} ${page}`)}
                    aria-current={
                      area === 1 && page === "Page 1" ? "page" : undefined
                    }
                    text={page}
                  />
                ))}
              </NavList>
            </NavDisclosure>
          );
        })}
      </Nav>
    </Frame>
  );
}

// The section of the current page closes just after the first render, like a
// section whose saved state only the browser knows.
function SavedAreas() {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const open = !element;
  return (
    <Frame
      ref={setElement}
      $border
      $p="none"
      className="h-60 w-60 overflow-y-auto"
    >
      <Nav aria-label="Saved areas" list={false}>
        {Array.from({ length: 14 }, (_, index) => {
          const area = index + 1;
          const current = area === 12;
          return (
            <NavDisclosure
              key={area}
              open={current && open}
              button={{
                "aria-current": (current && !open) || undefined,
                children: `Area ${area}`,
              }}
            >
              {current && open && (
                <NavList>
                  <NavLink
                    href={getHref("Saved page")}
                    aria-current="page"
                    text="Saved page"
                  />
                </NavList>
              )}
            </NavDisclosure>
          );
        })}
      </Nav>
    </Frame>
  );
}

// The section is a page too, and it shows when the person deletes the current
// page in it.
function Tree() {
  const [deleted, setDeleted] = useState(false);
  const rows = deleted ? pages.filter((page) => page !== "Page 28") : pages;
  return (
    <div className="grid justify-items-start gap-2">
      <Button onClick={() => setDeleted(true)}>Delete page</Button>
      <Frame $border $p="none" className="h-60 w-60 overflow-y-auto">
        <Nav aria-label="Tree" list={false}>
          <NavDisclosure
            defaultOpen
            button={{
              "aria-current": deleted ? "page" : undefined,
              children: "Parent page",
            }}
          >
            <NavList>
              {rows.map((page) => (
                <NavLink
                  key={page}
                  href={getHref(`Parent ${page}`)}
                  aria-current={page === "Page 28" ? "page" : undefined}
                  text={page}
                />
              ))}
            </NavList>
          </NavDisclosure>
        </Nav>
      </Frame>
    </div>
  );
}

// The rows are buttons, which have no address, and their section is current
// too.
function Views() {
  return (
    <Frame $border $p="none" className="h-60 w-60 overflow-y-auto">
      <Nav aria-label="Views" list={false}>
        <NavDisclosure
          defaultOpen
          button={{ "aria-current": true, children: "Mail" }}
        >
          <NavList>
            {pages.map((page) => (
              <NavLink
                key={page}
                render={<button type="button" />}
                aria-current={page === "Page 28" ? "page" : undefined}
                text={page.replace("Page", "Folder")}
              />
            ))}
          </NavList>
        </NavDisclosure>
      </Nav>
    </Frame>
  );
}

// The rows have no address, and most have the same text.
function Chats() {
  const [added, setAdded] = useState(false);
  const [current, setCurrent] = useState(0);
  const add = () => {
    setAdded(true);
    setCurrent(pages.length);
  };
  const chats = pages.map(() => "New chat");
  return (
    <div className="grid justify-items-start gap-2">
      <div className="flex gap-2">
        <Button onClick={() => setCurrent(pages.length - 1)}>Last chat</Button>
        <Button onClick={add}>Add chat</Button>
      </div>
      <Frame $border $p="none" className="h-60 w-60 overflow-y-auto">
        <Nav aria-label="Chats" list={false}>
          <NavDisclosure button="All chats">
            <NavList>
              {[...chats, ...(added ? ["Added chat"] : [])].map(
                (text, index) => (
                  <NavLink
                    key={index}
                    render={<button type="button" />}
                    aria-current={index === current ? "page" : undefined}
                    text={text}
                  />
                ),
              )}
            </NavList>
          </NavDisclosure>
        </Nav>
      </Frame>
    </div>
  );
}

interface DrawerProps {
  label: string;
  /** Whether the section opens, and its links mount, only with the drawer. */
  lazy?: boolean;
}

// The dialog moves the focus to its first control, the button of the section.
function Drawer({ label, lazy }: DrawerProps) {
  const [open, setOpen] = useState(false);
  const [sectionOpen, setSectionOpen] = useState(!lazy);
  const onOpenChange = (open: boolean) => {
    setOpen(open);
    if (lazy) {
      setSectionOpen(open);
    }
  };
  return (
    <DialogProvider open={open} setOpen={onOpenChange}>
      <DialogDisclosure>Open {label}</DialogDisclosure>
      <Dialog aria-label={label}>
        <div className="h-60 w-60 overflow-y-auto">
          <Nav aria-label={`Pages of ${label}`} list={false}>
            <NavDisclosure
              open={sectionOpen}
              setOpen={setSectionOpen}
              button="Pages"
              content={{ unmountOnHide: lazy }}
            >
              <NavList>
                {pages.map((page) => (
                  <NavLink
                    key={page}
                    href={getHref(page)}
                    aria-current={page === "Page 28" ? "page" : undefined}
                    text={page}
                  />
                ))}
              </NavList>
            </NavDisclosure>
          </Nav>
        </div>
      </Dialog>
    </DialogProvider>
  );
}

interface FavoritesProps {
  label: string;
  /** Whether the rows are buttons, which have no address. */
  buttons?: boolean;
}

// The favorites repeat links of the full list.
function Favorites({ label, buttons }: FavoritesProps) {
  const [current, setCurrent] = useState("Page 1");
  const renderLink = (page: string) => (
    <NavLink
      key={page}
      {...(buttons
        ? { render: <button type="button" /> }
        : { href: getHref(page) })}
      aria-current={page === current ? "page" : undefined}
      onClick={(event) => {
        event.preventDefault();
        setCurrent(page);
      }}
      text={page}
    />
  );
  return (
    <Frame $border $p="none" className="h-60 w-60 overflow-y-auto">
      <Nav aria-label={label} list={false}>
        <NavList aria-label="Favorite pages">
          {["Page 24", "Page 25"].map(renderLink)}
        </NavList>
        <NavList aria-label="All pages">{pages.map(renderLink)}</NavList>
      </Nav>
    </Frame>
  );
}

interface AppFrameProps {
  children?: ReactNode;
}

// The navigation scrolls together with the content of the app.
function AppFrame({ children }: AppFrameProps) {
  return (
    <Frame
      $border
      role="region"
      aria-label="App"
      className="h-60 w-60 overflow-y-auto"
    >
      {children}
      <main>The content of the app</main>
    </Frame>
  );
}

export default function Example() {
  return (
    <div className="flex flex-wrap gap-6">
      {/* A page that stays mounted while another one shows. */}
      <main hidden>The last page</main>
      <Docs />
      <Sections label="Filled" fill />
      <Sections label="Plain" />
      <Sections label="Lazy" unmountOnHide />
      <ClosedSections label="Closed" />
      <ClosedSections label="Unmounted" unmountOnHide />
      <ClosedSections label="Marked" unmountOnHide marked />
      <ClosedSections label="Late" unmountOnHide late />
      <Areas />
      <SavedAreas />
      <Tree />
      <Views />
      <Chats />
      <Drawer label="drawer" />
      <Drawer label="lazy drawer" lazy />
      <Favorites label="Favorites" />
      <Favorites label="Shortcuts" buttons />
      <AppFrame>
        <Pages aria-label="App pages" current="Page 28" />
      </AppFrame>
      <Frame $border $p="none" className="h-60 w-60 overflow-y-auto">
        <Pages aria-label="Still" current="Page 28" scrollToCurrent={false} />
      </Frame>
    </div>
  );
}
