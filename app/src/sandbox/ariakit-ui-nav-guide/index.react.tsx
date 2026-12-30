/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import type { NavProps } from "@ariakit/ui/components/nav.ariakit.react";
import {
  Nav,
  NavButton,
  NavButtonContent,
  NavDisclosure,
  NavGroup,
  NavGroupLabel,
  NavItem,
  NavLink,
  NavList,
} from "@ariakit/ui/components/nav.ariakit.react";
import { navList } from "@ariakit/ui/styles/nav";
import type { MouseEvent } from "react";
import { useState } from "react";
import {
  Example,
  ExampleGrid,
} from "#app/components/ariakit-ui-example.react.tsx";

/**
 * Keeps the current link of a navigation in state. A click makes a link
 * current, so the bar can be watched as it moves.
 */
function useCurrentLink(initialCurrent: string) {
  const [current, setCurrent] = useState(initialCurrent);
  return (name: string) => ({
    href: `#${name.toLowerCase()}`,
    "aria-current": current === name ? ("page" as const) : undefined,
    children: name,
    onClick: (event: MouseEvent) => {
      event.preventDefault();
      setCurrent(name);
    },
  });
}

interface TreeNavProps extends NavProps {
  /** The name of the link that is current at first. */
  initialCurrent: string;
  /** The dot at each link of the nested list. */
  dots?: "bullet" | "circle";
  /** Whether the navigation has a fourth level. */
  deep?: boolean;
}

/** A navigation with three levels of links, or four with `deep`. */
function TreeNav({ initialCurrent, dots, deep, ...props }: TreeNavProps) {
  const getProps = useCurrentLink(initialCurrent);
  return (
    <Nav className="w-full" {...props}>
      <NavLink {...getProps("Overview")} />
      <NavItem>
        <NavLink {...getProps("Guides")} />
        <NavList $marker={dots}>
          <NavLink {...getProps("Install")} />
          <NavItem>
            <NavLink {...getProps("Configure")} />
            <NavList>
              {deep ? (
                <NavItem>
                  <NavLink {...getProps("Theme")} />
                  <NavList>
                    <NavLink {...getProps("Colors")} />
                  </NavList>
                </NavItem>
              ) : (
                <NavLink {...getProps("Theme")} />
              )}
            </NavList>
          </NavItem>
          <NavLink {...getProps("Deploy")} />
        </NavList>
      </NavItem>
      <NavLink {...getProps("FAQ")} />
    </Nav>
  );
}

/**
 * Links on a guide around a disclosure, whose links are not on the guide. The
 * bar leaves the guide while a link of the disclosure is current.
 */
function DisclosureNav(props: NavProps) {
  const getProps = useCurrentLink("Overview");
  return (
    <Nav $guide="smooth" bar className="w-full" {...props}>
      <NavLink {...getProps("Overview")} />
      <NavDisclosure button="Guides" defaultOpen>
        <NavList>
          <NavLink {...getProps("Install")} />
          <NavLink {...getProps("Deploy")} />
        </NavList>
      </NavDisclosure>
      <NavLink {...getProps("FAQ")} />
      <NavLink {...getProps("Support")} />
    </Nav>
  );
}

/**
 * Links on a guide where one link keeps its bar at the end side, off the guide.
 * The guide has no bar while that link is current.
 */
function OffGuideBarNav(props: NavProps) {
  const getProps = useCurrentLink("Guides");
  return (
    <Nav $guide="smooth" bar className="w-full" {...props}>
      <NavLink {...getProps("Overview")} />
      <NavLink {...getProps("Guides")} />
      <NavLink {...getProps("Support")} bar={{ $side: "end" }} />
    </Nav>
  );
}

/**
 * Links with dots on a guide, where the link in the middle keeps its bar at the
 * end side. The bar on the guide still passes the dot of that link.
 */
function OffGuideBarDotsNav(props: NavProps) {
  const getProps = useCurrentLink("Overview");
  return (
    <Nav $marker="bullet" $guide="smooth" bar className="w-full" {...props}>
      <NavLink {...getProps("Overview")} />
      <NavLink {...getProps("Guides")} bar={{ $side: "end" }} />
      <NavLink {...getProps("Support")} />
    </Nav>
  );
}

/**
 * Links on a guide whose nested list gets dots from a button. A link renders a
 * marker only in a list with a marker, so the dots come later, and the bar of
 * the current link moves to stop at its dot.
 */
function LaterDotsNav(props: NavProps) {
  const [dots, setDots] = useState(false);
  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Button aria-pressed={dots} onClick={() => setDots((value) => !value)}>
          Show dots
        </Button>
      </div>
      <TreeNav
        $guide="smooth"
        bar
        dots={dots ? "bullet" : undefined}
        initialCurrent="Configure"
        {...props}
      />
    </div>
  );
}

/**
 * Links on a guide in a list that the children render, with `list={false}`. The
 * list sets its own marker, which the navigation can't read, so its links keep
 * their dots.
 */
function ChildListNav(props: NavProps) {
  const getProps = useCurrentLink("Overview");
  return (
    <Nav $guide="smooth" bar list={false} className="w-full" {...props}>
      <ul {...navList.jsx({ $marker: "bullet", $gutter: true })}>
        <NavLink {...getProps("Overview")} />
        <NavLink {...getProps("Guides")} />
        <NavLink {...getProps("FAQ")} />
      </ul>
    </Nav>
  );
}

/**
 * Links on a guide that change while the navigation stays, like the links of
 * another page. The bar glides from where it is to the current link of the new
 * links, and shows at once when the navigation had no links before. A link
 * added during a glide joins the bar where it is.
 */
function ChangingLinksNav(props: NavProps) {
  const [links, setLinks] = useState<"docs" | "blog" | "none">("docs");
  const [changelog, setChangelog] = useState(false);
  const getDocsProps = useCurrentLink("Overview");
  const getBlogProps = useCurrentLink("Archive");
  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => setLinks("docs")}>Show docs links</Button>
        <Button onClick={() => setLinks("blog")}>Show blog links</Button>
        <Button onClick={() => setLinks("none")}>Show no links</Button>
        <Button onClick={() => setChangelog(true)}>Add a Changelog link</Button>
      </div>
      <Nav $guide="smooth" bar className="w-full" {...props}>
        {links === "docs" && (
          <>
            <NavLink {...getDocsProps("Overview")} />
            <NavLink {...getDocsProps("Install")} />
            <NavLink {...getDocsProps("Configure")} />
            <NavLink {...getDocsProps("Deploy")} />
            <NavLink {...getDocsProps("FAQ")} />
            {changelog && <NavLink {...getDocsProps("Changelog")} />}
          </>
        )}
        {links === "blog" && (
          <>
            <NavLink {...getBlogProps("Latest")} />
            <NavLink {...getBlogProps("Releases")} />
            <NavLink {...getBlogProps("Archive")} />
          </>
        )}
      </Nav>
    </div>
  );
}

/**
 * A tree with rows of every kind. The boxes of the links and of the button have
 * the full width. The box of the disclosure moves in, and its links are not on
 * the guide, so they keep their numbers. The other lists show none.
 */
function MixedTreeNav(props: NavProps) {
  const getProps = useCurrentLink("Install");
  return (
    <Nav ordered $guide="tree" bar className="w-full" {...props}>
      <NavItem>
        <NavLink {...getProps("Guides")} />
        <NavList ordered>
          <NavLink {...getProps("Install")} />
          <li>
            <NavButton>
              <NavButtonContent>Show more</NavButtonContent>
            </NavButton>
          </li>
          <NavDisclosure button="Advanced" defaultOpen>
            <NavList ordered>
              <NavLink {...getProps("Cache")} />
              <NavLink {...getProps("Proxy")} />
            </NavList>
          </NavDisclosure>
          <NavLink {...getProps("Deploy")} />
        </NavList>
      </NavItem>
      <NavLink {...getProps("FAQ")} />
    </Nav>
  );
}

/** A tree whose links get smaller at each level. */
function SmallLinksTreeNav(props: NavProps) {
  const getProps = useCurrentLink("Theme");
  return (
    <Nav $guide="tree" bar className="w-full" {...props}>
      <NavItem>
        <NavLink {...getProps("Guides")} />
        <NavList>
          <NavItem>
            <NavLink {...getProps("Configure")} $size="sm" />
            <NavList>
              <NavLink {...getProps("Theme")} $size="xs" />
            </NavList>
          </NavItem>
        </NavList>
      </NavItem>
    </Nav>
  );
}

export default function NavGuideExamples() {
  return (
    <ExampleGrid>
      <Example
        title="Numbered links"
        description="Without a guide, the numbers sit as near to the links as they do on a guide."
        code={`
          <Nav ordered>
            <NavLink>Overview</NavLink>
          </Nav>
        `}
      >
        <TreeNav aria-label="Numbered links" ordered initialCurrent="Guides" />
      </Example>

      <Example
        title="Numbers on a guide"
        description="The guide joins the numbers and bends into the nested lists."
        code={`
          <Nav ordered $guide="smooth">
            <NavLink>Overview</NavLink>
          </Nav>
        `}
      >
        <TreeNav
          aria-label="Numbers on a guide"
          ordered
          $guide="smooth"
          initialCurrent="Guides"
        />
      </Example>

      <Example
        title="Numbered group"
        description="An ordered list in a group makes room for its own numbers, as an ordered navigation does."
        code={`
          <Nav list={false}>
            <NavGroup>
              <NavGroupLabel>Setup</NavGroupLabel>
              <NavList ordered>
                <NavLink>Install</NavLink>
              </NavList>
            </NavGroup>
          </Nav>
        `}
      >
        <Nav aria-label="Numbered group" list={false} className="w-full">
          <NavGroup>
            <NavGroupLabel>Setup</NavGroupLabel>
            <NavList ordered>
              <NavLink href="#install">Install</NavLink>
              <NavLink href="#configure" aria-current="page">
                Configure
              </NavLink>
              <NavLink href="#deploy">Deploy</NavLink>
            </NavList>
          </NavGroup>
        </Nav>
      </Example>

      <Example
        title="Numbered group on a guide"
        description="One guide runs along all groups, so the gutter of the numbers moves the guide of every group."
        code={`
          <Nav list={false} $guide="smooth">
            <NavGroup>
              <NavGroupLabel>Setup</NavGroupLabel>
              <NavList ordered>
                <NavLink>Install</NavLink>
              </NavList>
            </NavGroup>
            <NavGroup>
              <NavGroupLabel>Reference</NavGroupLabel>
              <NavList>
                <NavLink>API</NavLink>
              </NavList>
            </NavGroup>
          </Nav>
        `}
      >
        <Nav
          aria-label="Numbered group on a guide"
          list={false}
          $guide="smooth"
          className="w-full"
        >
          <NavGroup>
            <NavGroupLabel>Setup</NavGroupLabel>
            <NavList ordered>
              <NavLink href="#install">Install</NavLink>
              <NavLink href="#configure">Configure</NavLink>
            </NavList>
          </NavGroup>
          <NavGroup>
            <NavGroupLabel>Reference</NavGroupLabel>
            <NavList>
              <NavLink href="#api">API</NavLink>
              <NavLink href="#cli">CLI</NavLink>
            </NavList>
          </NavGroup>
        </Nav>
      </Example>

      <Example
        title="Numbered group in a disclosure"
        description="The label of a group with numbers lines up with its links in the body of a disclosure too."
        code={`
          <Nav>
            <NavDisclosure button="Guides">
              <NavGroup>
                <NavGroupLabel>Setup</NavGroupLabel>
                <NavList ordered>
                  <NavLink>Install</NavLink>
                </NavList>
              </NavGroup>
            </NavDisclosure>
          </Nav>
        `}
      >
        <Nav aria-label="Numbered group in a disclosure" className="w-full">
          <NavLink href="#overview">Overview</NavLink>
          <NavDisclosure button="Guides" defaultOpen>
            <NavGroup>
              <NavGroupLabel>Setup</NavGroupLabel>
              <NavList ordered>
                <NavLink href="#install">Install</NavLink>
                <NavLink href="#deploy">Deploy</NavLink>
              </NavList>
            </NavGroup>
          </NavDisclosure>
        </Nav>
      </Example>

      <Example
        title="Padded link on a guide"
        description="A link with its own padding keeps the guide continuous with the links around it, and its bar still stops at its number."
        code={`
          <Nav ordered $guide="smooth" bar>
            <NavLink>Overview</NavLink>
            <NavLink $p={3} aria-current="page">Guides</NavLink>
            <NavLink>FAQ</NavLink>
          </Nav>
        `}
      >
        <Nav
          aria-label="Padded link on a guide"
          ordered
          $guide="smooth"
          bar
          className="w-full"
        >
          <NavLink href="#overview">Overview</NavLink>
          <NavLink href="#guides" $p={3} aria-current="page">
            Guides
          </NavLink>
          <NavLink href="#faq">FAQ</NavLink>
        </Nav>
      </Example>

      <Example
        title="Bar on the guide"
        description="The bar of the current link draws on the guide. Click a link to make it current."
        code={`
          <Nav $guide="smooth" bar>
            <NavLink aria-current="page">Guides</NavLink>
          </Nav>
        `}
      >
        <TreeNav
          aria-label="Bar on the guide"
          $guide="smooth"
          bar
          initialCurrent="Guides"
        />
      </Example>

      <Example
        title="Bar and dots"
        description="The bar stops at the dot of the current link, and the dot fills with the bar color."
        code={`
          <Nav $guide="smooth" bar>
            <NavItem>
              <NavLink>Guides</NavLink>
              <NavList $marker="bullet">
                <NavLink aria-current="page">Configure</NavLink>
              </NavList>
            </NavItem>
          </Nav>
        `}
      >
        <TreeNav
          aria-label="Bar and dots"
          $guide="smooth"
          bar
          dots="bullet"
          initialCurrent="Configure"
        />
      </Example>

      <Example
        title="Bar and circles"
        description="The guide and the bar run to each circle with no gap, and the circle of the current link fills with the bar color."
        code={`
          <Nav $guide="smooth" bar>
            <NavItem>
              <NavLink>Guides</NavLink>
              <NavList $marker="circle">
                <NavLink aria-current="page">Configure</NavLink>
              </NavList>
            </NavItem>
          </Nav>
        `}
      >
        <TreeNav
          aria-label="Bar and circles"
          $guide="smooth"
          bar
          dots="circle"
          initialCurrent="Configure"
        />
      </Example>

      <Example
        title="Dots that come later"
        description="A link renders no marker until its list has one. When the dots come, the bar of the current link stops at its dot."
        code={`
          <Nav $guide="smooth" bar>
            <NavItem>
              <NavLink>Guides</NavLink>
              <NavList $marker={dots ? "bullet" : undefined}>
                <NavLink aria-current="page">Configure</NavLink>
              </NavList>
            </NavItem>
          </Nav>
        `}
      >
        <LaterDotsNav aria-label="Dots that come later" />
      </Example>

      <Example
        title="Dots from a custom list"
        description="A list element that sets its own marker, in place of a NavList, keeps the dots of its links."
        code={`
          <Nav
            $guide="smooth"
            bar
            list={<ul {...navList.jsx({ $marker: "bullet", $gutter: true })} />}
          >
            <NavLink aria-current="page">Overview</NavLink>
          </Nav>
        `}
      >
        <TreeNav
          aria-label="Dots from a custom list"
          $guide="smooth"
          bar
          list={<ul {...navList.jsx({ $marker: "bullet", $gutter: true })} />}
          initialCurrent="Overview"
        />
      </Example>

      <Example
        title="Dots from a list in the children"
        description="With list={false}, a list in the children that sets its own marker keeps the dots of its links."
        code={`
          <Nav $guide="smooth" bar list={false}>
            <ul {...navList.jsx({ $marker: "bullet", $gutter: true })}>
              <NavLink aria-current="page">Overview</NavLink>
            </ul>
          </Nav>
        `}
      >
        <ChildListNav aria-label="Dots from a list in the children" />
      </Example>

      <Example
        title="Ringed circles"
        description="A ring in the bar color covers the edge of the circle of the current link and grows out of it, so the circle stays hollow at every bar width."
        code={`
          <Nav $marker="circle" $guide="smooth" bar $markerHighlight="ring">
            <NavLink aria-current="page">Guides</NavLink>
          </Nav>
        `}
      >
        <TreeNav
          aria-label="Ringed circles"
          $marker="circle"
          $guide="smooth"
          bar
          $markerHighlight="ring"
          initialCurrent="Guides"
        />
      </Example>

      <Example
        title="Ringed numbers"
        description="A ring in the bar color lights up around the number of the current link."
        code={`
          <Nav ordered $guide="smooth" bar $markerHighlight="ring">
            <NavLink aria-current="page">Guides</NavLink>
          </Nav>
        `}
      >
        <TreeNav
          aria-label="Ringed numbers"
          ordered
          $guide="smooth"
          bar
          $markerHighlight="ring"
          initialCurrent="Guides"
        />
      </Example>

      <Example
        title="Bar at the end"
        description="A bar at the end side stays a plain bar, off the guide."
        code={`
          <Nav $guide="smooth" bar={{ $side: "end" }}>
            <NavLink aria-current="page">Guides</NavLink>
          </Nav>
        `}
      >
        <TreeNav
          aria-label="Bar at the end"
          $guide="smooth"
          bar={{ $side: "end" }}
          initialCurrent="Guides"
        />
      </Example>

      <Example
        title="Tree"
        description="The surface of each link has the full width. Only its content moves in, after one line for each level above it, up to the third level. The bar stays at the start of the links. Click a link to make it current."
        code={`
          <Nav $guide="tree" bar>
            <NavItem>
              <NavLink>Guides</NavLink>
              <NavList>
                <NavLink aria-current="page">Install</NavLink>
              </NavList>
            </NavItem>
          </Nav>
        `}
      >
        <TreeNav
          aria-label="Tree"
          $guide="tree"
          bar
          deep
          initialCurrent="Install"
        />
      </Example>

      <Example
        title="Tree with an inset bar"
        description="The bar is at the start of the surface of the current link, and the content of the link makes room for it from its own level."
        code={`
          <Nav $guide="tree" bar={{ $offset: "inset" }}>
            <NavItem>
              <NavLink>Guides</NavLink>
              <NavList>
                <NavLink aria-current="page">Install</NavLink>
              </NavList>
            </NavItem>
          </Nav>
        `}
      >
        <TreeNav
          aria-label="Tree with an inset bar"
          $guide="tree"
          bar={{ $offset: "inset" }}
          initialCurrent="Install"
        />
      </Example>

      <Example
        title="Tree with other rows"
        description="A button is a row of the tree too. A disclosure moves in with its box, and its links keep their numbers. The lists of the tree show none."
        code={`
          <Nav ordered $guide="tree" bar>
            <NavItem>
              <NavLink>Guides</NavLink>
              <NavList ordered>
                <NavLink aria-current="page">Install</NavLink>
                <li>
                  <NavButton>
                    <NavButtonContent>Show more</NavButtonContent>
                  </NavButton>
                </li>
                <NavDisclosure button="Advanced">
                  <NavList ordered>
                    <NavLink>Cache</NavLink>
                  </NavList>
                </NavDisclosure>
              </NavList>
            </NavItem>
          </Nav>
        `}
      >
        <MixedTreeNav aria-label="Tree with other rows" />
      </Example>

      <Example
        title="Tree with smaller links"
        description="Links with a smaller font move in by the same length as their lists, so every surface has the full width, and the bar stays in place."
        code={`
          <Nav $guide="tree" bar>
            <NavItem>
              <NavLink>Guides</NavLink>
              <NavList>
                <NavItem>
                  <NavLink $size="sm">Configure</NavLink>
                  <NavList>
                    <NavLink $size="xs" aria-current="page">Theme</NavLink>
                  </NavList>
                </NavItem>
              </NavList>
            </NavItem>
          </Nav>
        `}
      >
        <SmallLinksTreeNav aria-label="Tree with smaller links" />
      </Example>

      <Example
        title="Tree in a disclosure"
        description="A tree inside a section of another navigation, in a nested list. Its links, lines, and bar move back together, as the other links of the section do, and the tree counts only its own levels."
        code={`
          <Nav bar>
            <NavItem>
              <NavLink>Project</NavLink>
              <NavList>
                <NavDisclosure button="Files">
                  <NavList>
                    <NavLink>Readme</NavLink>
                  </NavList>
                  <Nav $guide="tree" bar>
                    <NavItem>
                      <NavLink>Guides</NavLink>
                      <NavList>
                        <NavLink aria-current="page">Install</NavLink>
                      </NavList>
                    </NavItem>
                  </Nav>
                </NavDisclosure>
              </NavList>
            </NavItem>
          </Nav>
        `}
      >
        <Nav aria-label="Navigation around a tree" bar className="w-full">
          <NavItem>
            <NavLink href="#project">Project</NavLink>
            <NavList>
              <NavDisclosure button="Files" defaultOpen>
                <NavList>
                  <NavLink href="#readme">Readme</NavLink>
                </NavList>
                <TreeNav
                  aria-label="Tree in a disclosure"
                  $guide="tree"
                  bar
                  deep
                  initialCurrent="Install"
                />
              </NavDisclosure>
            </NavList>
          </NavItem>
        </Nav>
      </Example>

      <Example
        title="Tree in another tree"
        description="A tree in a nested list of another tree, which is in a nested list too. Each tree counts only its own levels."
        code={`
          <Nav>
            <NavItem>
              <NavLink>Project</NavLink>
              <NavList>
                <li>
                  <Nav $guide="tree">
                    <NavItem>
                      <NavLink>Packages</NavLink>
                      <NavList>
                        <li>
                          <Nav $guide="tree" bar>
                            <NavLink aria-current="page">Overview</NavLink>
                          </Nav>
                        </li>
                      </NavList>
                    </NavItem>
                  </Nav>
                </li>
              </NavList>
            </NavItem>
          </Nav>
        `}
      >
        <Nav aria-label="Navigation around two trees" className="w-full">
          <NavItem>
            <NavLink href="#project">Project</NavLink>
            <NavList>
              <li>
                <Nav aria-label="Tree around a tree" $guide="tree">
                  <NavItem>
                    <NavLink href="#packages">Packages</NavLink>
                    <NavList>
                      <li>
                        <TreeNav
                          aria-label="Tree in another tree"
                          $guide="tree"
                          bar
                          deep
                          initialCurrent="Install"
                        />
                      </li>
                    </NavList>
                  </NavItem>
                </Nav>
              </li>
            </NavList>
          </NavItem>
        </Nav>
      </Example>

      <Example
        title="Numbers in a tree"
        description="The lists of a tree have no numbers, but a navigation of another kind inside the tree keeps the room for its own."
        code={`
          <Nav $guide="tree" list={false}>
            <Nav ordered>
              <NavLink aria-current="page">Install</NavLink>
              <NavLink>Deploy</NavLink>
            </Nav>
          </Nav>
        `}
      >
        <Nav
          aria-label="Tree around numbers"
          $guide="tree"
          list={false}
          className="w-full"
        >
          <Nav aria-label="Numbers in a tree" ordered>
            <NavLink href="#install" aria-current="page">
              Install
            </NavLink>
            <NavLink href="#deploy">Deploy</NavLink>
          </Nav>
        </Nav>
      </Example>

      <Example
        title="Horizontal tree"
        description="A guide needs a vertical navigation, so a horizontal one looks the same as without it. The links keep the width of their content, and their numbers."
        code={`
          <Nav ordered $guide="tree" $layout="horizontal">
            <NavLink aria-current="page">Install</NavLink>
            <NavLink>Deploy</NavLink>
          </Nav>
        `}
      >
        <Nav
          aria-label="Horizontal tree"
          ordered
          $guide="tree"
          $layout="horizontal"
          className="w-full"
        >
          <NavLink href="#install" aria-current="page">
            Install
          </NavLink>
          <NavLink href="#deploy">Deploy</NavLink>
        </Nav>
      </Example>

      <Example
        title="Disclosure in a guide"
        description="The guide and the markers don't join the rows of a disclosure, and its links keep their plain bars."
        code={`
          <Nav ordered $guide="smooth" bar>
            <NavLink>Overview</NavLink>
            <NavDisclosure button="Guides">
              <NavList>
                <NavLink aria-current="page">Install</NavLink>
              </NavList>
            </NavDisclosure>
          </Nav>
        `}
      >
        <Nav
          aria-label="Disclosure in a guide"
          ordered
          $guide="smooth"
          bar
          className="w-full"
        >
          <NavLink href="#overview">Overview</NavLink>
          <NavDisclosure button="Guides" defaultOpen>
            <NavList>
              <NavLink href="#install" aria-current="page">
                Install
              </NavLink>
              <NavLink href="#deploy">Deploy</NavLink>
            </NavList>
          </NavDisclosure>
          <NavLink href="#faq">FAQ</NavLink>
        </Nav>
      </Example>

      <Example
        title="Bar around a disclosure"
        description="The bar leaves the guide while a link of the disclosure is current, and comes back to the guide with a link around the disclosure. Click a link to make it current."
        code={`
          <Nav $guide="smooth" bar>
            <NavLink aria-current="page">Overview</NavLink>
            <NavDisclosure button="Guides">
              <NavList>
                <NavLink>Install</NavLink>
              </NavList>
            </NavDisclosure>
            <NavLink>FAQ</NavLink>
          </Nav>
        `}
      >
        <DisclosureNav aria-label="Bar around a disclosure" />
      </Example>

      <Example
        title="Bar off the guide on one link"
        description="One link keeps its bar at the end side. When it becomes current, the bar leaves the guide at once. Click a link to make it current."
        code={`
          <Nav $guide="smooth" bar>
            <NavLink>Overview</NavLink>
            <NavLink aria-current="page">Guides</NavLink>
            <NavLink bar={{ $side: "end" }}>Support</NavLink>
          </Nav>
        `}
      >
        <OffGuideBarNav aria-label="Bar off the guide on one link" />
      </Example>

      <Example
        title="Bar off the guide between dots"
        description="The dot of a link whose bar is off the guide lights up while the bar on the guide passes it."
        code={`
          <Nav $marker="bullet" $guide="smooth" bar>
            <NavLink aria-current="page">Overview</NavLink>
            <NavLink bar={{ $side: "end" }}>Guides</NavLink>
            <NavLink>Support</NavLink>
          </Nav>
        `}
      >
        <OffGuideBarDotsNav aria-label="Bar off the guide between dots" />
      </Example>

      <Example
        title="Bar on a guide whose links change"
        description="The links change while the navigation stays, like the links of another page. The bar glides from where it is to the current link of the new links. Click a link to make it current, or a button to change the links."
        code={`
          <Nav $guide="smooth" bar>
            {links.map((link) => (
              <NavLink key={link.href} {...link} />
            ))}
          </Nav>
        `}
      >
        <ChangingLinksNav aria-label="Bar on a guide whose links change" />
      </Example>
    </ExampleGrid>
  );
}
