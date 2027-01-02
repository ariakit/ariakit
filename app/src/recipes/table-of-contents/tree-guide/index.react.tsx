import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import {
  NavLinkLabel,
  NavSlot,
} from "@ariakit/ui/components/nav.ariakit.react";
import { Prose } from "@ariakit/ui/components/prose.ariakit.react";
import {
  Shell,
  ShellMain,
  ShellMainBody,
  ShellSidebar,
  ShellSidebarBody,
} from "@ariakit/ui/components/shell.ariakit.react";
import {
  Toc,
  TocItem,
  TocLink,
  TocList,
} from "@ariakit/ui/components/toc.ariakit.react";
import type { TablerIcon } from "@tabler/icons-react";
import {
  IconAccessible,
  IconBook,
  IconBox,
  IconBraces,
  IconHash,
  IconLayoutGrid,
} from "@tabler/icons-react";
import { Fragment } from "react";

interface Section {
  slug: string;
  title: string;
  /** The icon of the row. Without one, the row shows its number. */
  icon?: TablerIcon;
  children?: Section[];
}

const sections: Section[] = [
  { slug: "overview", title: "Overview", icon: IconBook },
  {
    slug: "examples",
    title: "Examples",
    icon: IconLayoutGrid,
    children: [
      { slug: "basic-card", title: "Basic card" },
      { slug: "card-with-image", title: "Card with image" },
      { slug: "clickable-card", title: "Clickable card" },
    ],
  },
  {
    slug: "api",
    title: "API",
    icon: IconBraces,
    children: [
      {
        slug: "card",
        title: "Card",
        icon: IconBox,
        children: [
          { slug: "card-padding", title: "padding", icon: IconHash },
          { slug: "card-elevation", title: "elevation", icon: IconHash },
        ],
      },
      { slug: "card-title", title: "CardTitle", icon: IconBox },
    ],
  },
  { slug: "accessibility", title: "Accessibility", icon: IconAccessible },
];

const text =
  "A card groups the details of one thing, such as a product or a person, and keeps them apart from the content around it.";

const details =
  "Keep the content short. When a card needs more than a few lines, link to a page with the rest of the details.";

function Article({ items, level }: { items: Section[]; level: number }) {
  const render = level === 2 ? <h2 /> : level === 3 ? <h3 /> : <h4 />;
  return items.map((item) => (
    <Fragment key={item.slug}>
      <Heading id={item.slug} render={render}>
        <a href={`#${item.slug}`}>{item.title}</a>
      </Heading>
      <p>{text}</p>
      <p>{details}</p>
      {item.children && <Article items={item.children} level={level + 1} />}
    </Fragment>
  ));
}

function Rows({ items }: { items: Section[] }) {
  return items.map((item, index) => {
    const link = (
      <TocLink href={`#${item.slug}`}>
        {/* The ordered list already gives the position of a numbered row. */}
        <NavSlot aria-hidden className="tabular-nums">
          {item.icon ? <item.icon /> : index + 1}
        </NavSlot>
        <NavLinkLabel>{item.title}</NavLinkLabel>
      </TocLink>
    );
    if (!item.children) {
      return <Fragment key={item.slug}>{link}</Fragment>;
    }
    const ordered = item.children.every((child) => !child.icon);
    return (
      <TocItem key={item.slug}>
        {link}
        <TocList ordered={ordered}>
          <Rows items={item.children} />
        </TocList>
      </TocItem>
    );
  });
}

export default function Example() {
  return (
    <Shell>
      <ShellMain>
        <ShellMainBody>
          {/* The article text gets smaller in a narrow frame, so the sidebar
              keeps its room beside it. */}
          <Prose className="text-[clamp(0.625rem,2.5cqi,1rem)]">
            <Article items={sections} level={2} />
          </Prose>
        </ShellMainBody>
      </ShellMain>
      <ShellSidebar
        $side="end"
        $show
        $from="body"
        $border={false}
        $layer="transparent"
      >
        <ShellSidebarBody>
          {/* The surface of each row has the full width. Only the content moves
              in, after one line for each level above it. */}
          <Toc label="On this page" $guide="tree" $cover>
            <Rows items={sections} />
          </Toc>
        </ShellSidebarBody>
      </ShellSidebar>
    </Shell>
  );
}
