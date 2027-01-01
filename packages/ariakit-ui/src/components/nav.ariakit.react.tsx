import * as ak from "@ariakit/react";
import { useMergeRefs, useSafeLayoutEffect } from "@ariakit/react-utils";
import type { VariantProps } from "clava";
import { cx, splitProps } from "clava";
import * as React from "react";
import {
  appendOptionalChild,
  createOptionalRender,
  createRender,
  getRenderProps,
  isRenderable,
} from "../react-utils/create-render.react.ts";
import {
  LandmarkContext,
  useNestedLandmarks,
} from "../react-utils/landmark.react.ts";
import {
  DescriptionContext,
  useDescription,
  useDescriptionRegistry,
} from "../react-utils/use-description.react.ts";
import type {
  NavBarRangeEntry,
  NavBarRangeStore,
  UseNavBarRangeParams,
} from "../react-utils/use-nav-bar-range.react.ts";
import { useNavBarRange } from "../react-utils/use-nav-bar-range.react.ts";
import {
  NavBarTravelContext,
  useNavBarTravel,
} from "../react-utils/use-nav-bar-travel.react.ts";
import { useScrollToCurrent } from "../react-utils/use-scroll-to-current.react.ts";
import { carouselScrollerBase } from "../styles/carousel.ts";
import { isNamedBarOffset } from "../styles/control.ts";
import { frame } from "../styles/frame.ts";
import {
  nav,
  navButton,
  navButtonContent,
  navDisclosure,
  navDisclosureButton,
  navDisclosureContentBody,
  navDisclosureGroup,
  navGroup,
  navGroupLabel,
  navItem,
  navLink,
  navLinkBar,
  navLinkContent,
  navLinkDescription,
  navLinkGuide,
  navLinkGuideBar,
  navLinkLabel,
  navLinkMarker,
  navList,
  navSlot,
} from "../styles/nav.ts";
import { isCurrentPage } from "../utils/is-current-page.ts";
import type { ButtonProps } from "./button.ariakit.react.tsx";
import { Button } from "./button.ariakit.react.tsx";
import { Carousel, CarouselScroller } from "./carousel.ariakit.react.tsx";
import type { CarouselButtonRender } from "./carousel.ariakit.react.tsx";
import type {
  DisclosureButtonProps,
  DisclosureContentBodyProps,
  DisclosureContentProps,
  DisclosureProps,
} from "./disclosure.ariakit.react.tsx";
import {
  Disclosure,
  DisclosureButton,
  DisclosureButtonLabel,
  DisclosureContent,
  DisclosureContentBody,
} from "./disclosure.ariakit.react.tsx";

// Keep ancestors outermost first so current links can open every parent.
const NavDisclosureContext = React.createContext<readonly ak.DisclosureStore[]>(
  [],
);

/** A bar element, `NavLinkBar` props, or `true` for the default bar. */
export type NavLinkBarValue = boolean | React.ReactElement | NavLinkBarProps;

// Lets links inherit the navigation's default bar.
const NavBarContext = React.createContext<NavLinkBarValue | undefined>(
  undefined,
);

interface NavGuideBar {
  /** Registers the pieces of a link, and returns a function that removes it. */
  register: NavBarRangeStore["register"];
  /** Makes a link current, and returns a function that undoes it. */
  addCurrent: (id: string) => () => void;
}

/**
 * Covers the current link with a bar range so the bar on the guide glides to
 * the next current link.
 */
function createNavGuideBar(barRange: NavBarRangeStore): NavGuideBar {
  const entries = new Map<string, NavBarRangeEntry>();
  const ids = new Set<string>();
  let scheduled = false;
  const sync = () => {
    scheduled = false;
    const [id] = ids;
    // One range can't cover several current links, so CSS draws their bars.
    if (id == null || ids.size > 1) {
      barRange.clearRange();
      return;
    }
    // Bars away from the guide have no measurable piece. Show them immediately.
    if (!entries.get(id)?.bar.current) {
      barRange.clearRange();
      return;
    }
    barRange.setRange({ first: id, last: id });
  };
  // Wait for both links to register the change so the range travels directly
  // from the old link to the new one.
  const scheduleSync = () => {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(sync);
  };
  return {
    register: (id, entry) => {
      entries.set(id, entry);
      const unregister = barRange.register(id, entry);
      return () => {
        entries.delete(id);
        unregister();
      };
    },
    addCurrent: (id) => {
      ids.add(id);
      scheduleSync();
      return () => {
        ids.delete(id);
        scheduleSync();
      };
    },
  };
}

function useNavGuideBar(params: UseNavBarRangeParams) {
  const barRange = useNavBarRange(params);
  return React.useMemo(() => createNavGuideBar(barRange), [barRange]);
}

interface NavPiecesContextValue {
  /**
   * Whether the links render their guide piece, and their marker where
   * `markers` asks for it or the marker is an element of another component.
   */
  pieces: boolean;
  /**
   * Whether the navigation, a list around the links, or a custom list of the
   * navigation can set a marker. Without one, CSS hides the marker of a link,
   * so the links skip it.
   */
  markers: boolean;
  /** Whether the navigation has a guide that holds the bars of the links. */
  guided: boolean;
  /** The guide of the links that don't set their own. */
  guide?: NavLinkProps["guide"];
  /** The marker of the links that don't set their own. */
  marker?: NavLinkProps["marker"];
  /** The bar on the guide, which covers the current link. */
  guideBar?: NavGuideBar;
}

// What a navigation passes to its links. A list with a marker turns the pieces
// on for its own links.
const defaultPieces: NavPiecesContextValue = {
  pieces: false,
  markers: false,
  guided: false,
};
const NavPiecesContext =
  React.createContext<NavPiecesContextValue>(defaultPieces);

interface NavLinkPartsContextValue {
  /** Whether the bar of the link draws on the guide. */
  guided: boolean;
  /** The radius of the curves of the guide piece, which the bar follows. */
  radius?: NavLinkGuideProps["$radius"];
  /** Whether the navigation measures the pieces, so their range glides. */
  glide: boolean;
  /** Whether the link is current, so its bar shows. */
  current: boolean;
  /** Takes the bar on the guide, which the navigation measures. */
  barRef: React.RefObject<HTMLElement | null>;
  /** Takes the marker, which the navigation measures. */
  markerRef: React.RefObject<HTMLElement | null>;
}

// What a link passes to its bar and to its pieces.
const NavLinkPartsContext =
  React.createContext<NavLinkPartsContextValue | null>(null);

// Whether a `NavItem` already renders the list item around the link, and
// whether a `NavList` is nested in one.
const NavItemContext = React.createContext(false);

export interface NavProps
  extends
    ak.RoleProps<"nav">,
    // Map ordered to $ordered. The guide bends at every level, with $gap
    // between single-line rows and markers on each link's first line.
    Omit<
      VariantProps<typeof nav>,
      "$ordered" | "$branch" | "$itemGap" | "$baseGap" | "$markerSpan"
    > {
  /**
   * The list that holds the rows, as an element or `NavList` props. Defaults to
   * a `NavList` containing the children. Set `false` for groups that supply
   * their own lists. Links with default items need a `NavList` or another `ul`,
   * `ol`, or `menu`; use `item={false}` for standalone links.
   */
  list?: React.ReactElement | NavListProps | false;
  /**
   * Default bar for the current link, including links in groups and
   * disclosures. Set `true` for the default `NavLinkBar`, or supply an element
   * or props. A link's own `bar` prop overrides it. Omitted by default. With
   * `$guide`, the default bar draws on the guide, except with `tree`. Set
   * `bar={{ $offset: "inset" }}` to draw it inside the current link. If a
   * custom component renders the inset bar, set `$barWidth` on `Nav` so the
   * link and the bar share the width. The link can't read a `$width` set inside
   * the component.
   */
  bar?: NavLinkBarValue;
  /**
   * Renders the default list as an `ol` and numbers its top-level links with
   * markers before them, unless `$marker` sets another marker. Nested lists
   * stay unnumbered, unless a `NavList` sets its own marker with `ordered` or
   * `$marker`.
   */
  ordered?: boolean;
  /**
   * Custom guide element or `NavLinkGuide` props, such as an edge color, a line
   * style, or the radius of the curves, for the guide pieces of all links. A
   * link can set its own `guide`. `$guide` sets the shape of the bends and
   * whether the guide shows. The lines of `$guide="tree"` have no pieces.
   */
  guide?: React.ReactElement | NavLinkGuideProps;
  /**
   * Custom marker element or `NavLinkMarker` props, such as color variants, for
   * all links. A link can set its own `marker`. `$marker` sets which marker
   * shows.
   */
  marker?: React.ReactElement | NavLinkMarkerProps;
  /**
   * Whether the navigation renders a `nav` landmark. When omitted, it does
   * unless an ancestor `Nav` or a `ShellSidebar` with `landmark="nav"` already
   * renders one, in which case it renders a `div`. A name from `aria-label` or
   * `aria-labelledby` keeps the landmark. Set `false` where that ancestor is
   * outside this React tree, such as in an Astro island, or for rows that are
   * not navigation. A `Nav` set to `false` doesn't count as an ancestor
   * landmark, so a nested `Nav` without a name needs `false` too.
   */
  landmark?: boolean;
  /**
   * Whether a vertical navigation brings its current link into view when it
   * first shows and when the current link changes. It scrolls the nearest
   * scroll container around the link, such as a sidebar or the open section of
   * a filled `NavDisclosureGroup`, to put the link in the middle, but never the
   * page or a container with the main content. A link that is already in view
   * stays where it is. On a page from the server, the list scrolls once the
   * page hydrates. Set `false` for a list that has to open at its top, such as
   * in a menu, or that renders only the rows in view, where the link can appear
   * while the person scrolls. Defaults to `true`.
   */
  scrollToCurrent?: boolean;
  /**
   * Renders scroll buttons before and after a horizontal navigation, outside
   * the landmark. They show with a fine pointer while the navigation can scroll
   * toward their side. Defaults to `true`.
   */
  buttons?: boolean;
  /**
   * The button before a horizontal navigation, as `true`, an element, or
   * `CarouselButton` props. `false` omits it. Defaults to a button named
   * "Scroll backward".
   */
  previousButton?: CarouselButtonRender;
  /**
   * The button after a horizontal navigation, as `true`, an element, or
   * `CarouselButton` props. `false` omits it. Defaults to a button named
   * "Scroll forward".
   */
  nextButton?: CarouselButtonRender;
}

/**
 * A navigation landmark that wraps its rows in a `NavList` by default. Inside a
 * `Nav` landmark or a `ShellSidebar` with `landmark="nav"`, it renders the rows
 * without a second landmark unless it has a name. With `$layout="horizontal"`,
 * the rows scroll sideways without a scrollbar when they don't fit, fade at
 * each end while more rows lie that way, and "Scroll backward" and "Scroll
 * forward" buttons scroll them with a fine pointer. A wrapper holds the
 * navigation and the buttons, which sit outside the landmark, so the reading
 * and Tab order of the rows stay the same. The wrapper paints the surface of
 * the navigation and takes `className` and `style`.
 * @example
 * <Nav aria-label="Main" bar>
 *   <NavLink href="/" currentUrl="/">Home</NavLink>
 *   <NavLink href="/docs">Docs</NavLink>
 * </Nav>
 * @example
 * // The bar of the current link covers the line under the navigation.
 * <Nav aria-label="Settings" $layout="horizontal" $divider bar>
 *   <NavLink href="#members" currentUrl="#members" text="Members" />
 *   <NavLink href="#billing" currentUrl="#members" text="Billing" />
 * </Nav>
 * @example
 * <Nav aria-label="Docs" list={false}>
 *   <NavGroup>
 *     <NavGroupLabel>Getting started</NavGroupLabel>
 *     <NavList><NavLink href="/install">Install</NavLink></NavList>
 *   </NavGroup>
 * </Nav>
 * @example
 * <Nav aria-label="Steps" ordered $guide="smooth">
 *   <NavLink href="/install">Install</NavLink>
 *   <NavItem>
 *     <NavLink href="/configure">Configure</NavLink>
 *     <NavList>
 *       <NavLink href="/theme">Theme</NavLink>
 *     </NavList>
 *   </NavItem>
 * </Nav>
 * @example
 * // The surface of each link has the full width, and its content moves in.
 * <Nav aria-label="Files" $guide="tree">
 *   <NavItem>
 *     <NavLink href="/src">src</NavLink>
 *     <NavList>
 *       <NavLink href="/src/index.ts">index.ts</NavLink>
 *     </NavList>
 *   </NavItem>
 * </Nav>
 */
export function Nav({
  list,
  bar,
  ordered,
  guide,
  marker,
  landmark,
  scrollToCurrent = true,
  ref,
  buttons,
  previousButton,
  nextButton,
  children,
  ...props
}: NavProps) {
  const [variantProps, rest] = splitProps(props, nav);
  const landmarks = React.useContext(LandmarkContext);
  const named = rest["aria-label"] != null || rest["aria-labelledby"] != null;
  const isLandmark = landmark ?? (!landmarks.navigation || named);
  const nestedLandmarks = useNestedLandmarks(landmarks, {
    navigation: isLandmark,
  });
  const rows =
    list === false
      ? children
      : createRender(NavList, list, {
          children,
          render: ordered ? <ol /> : undefined,
        });
  const variants = nav.getVariants({ ...variantProps, $ordered: !!ordered });
  // The lists of a tree draw its lines, and its links have no markers, so the
  // links need no pieces, and their bars stay off the guide.
  const tree = variants.$guide === "tree";
  const hasGuide = variants.$guide !== false && !tree;
  // The guide needs a vertical navigation.
  const guided = hasGuide && variants.$layout !== "horizontal";
  const active = hasGuide || (variants.$marker !== "none" && !tree);
  // Custom lists can set markers outside this context, even with list={false}.
  // Render the markers and let CSS decide visibility.
  const customList =
    list === false || (React.isValidElement(list) && list.type !== NavList);
  const markers = variants.$marker !== "none" || customList;
  const rootRef = React.useRef<HTMLElement>(null);
  const navRef = useMergeRefs(rootRef, ref);
  // The markers read the whole range, so their highlight follows the bar as it
  // glides.
  const guideBar = useNavGuideBar({ rootRef });
  const pieces = React.useMemo<NavPiecesContextValue>(
    () => ({ pieces: active, markers, guided, guide, marker, guideBar }),
    [active, markers, guided, guide, marker, guideBar],
  );
  // A bar that is not on the guide travels from the last current link to the
  // new one.
  const barTravel = useNavBarTravel({ rootRef });
  useScrollToCurrent({
    rootRef,
    enabled: scrollToCurrent && variants.$layout !== "horizontal",
  });
  const navigation = () => {
    // A render prop from the caller still decides the element.
    const element = isLandmark ? undefined : <div />;
    if (variants.$layout !== "horizontal") {
      return (
        <ak.Role.nav
          ref={navRef}
          render={element}
          {...nav.jsx({ ...variantProps, $ordered: !!ordered })}
          {...rest}
        >
          {rows}
        </ak.Role.nav>
      );
    }
    // Paint the frame on the carousel so the fades affect only the links. Keep
    // the buttons outside the navigation landmark and apply the gap between
    // links.
    const [surfaceProps] = splitProps({ ...variants, $gap: undefined }, frame);
    const { className, style, ...navProps } = variantProps;
    return (
      <Carousel
        $kind="row"
        {...surfaceProps}
        $bleed="var(--ak-frame-padding)"
        buttons={buttons}
        previousButton={previousButton}
        nextButton={nextButton}
        // The buttons sit at the start and the end of the navigation, and hide
        // with it.
        dir={rest.dir}
        hidden={rest.hidden}
        className={cx(
          variants.$kind === "segmented" && "ui-base:w-fit",
          className,
        )}
        style={style}
      >
        <CarouselScroller
          recipe={carouselScrollerBase}
          $fade
          {...nav.jsx({ ...navProps, $ordered: !!ordered })}
          render={<ak.Role.nav ref={navRef} render={element} {...rest} />}
        >
          {rows}
        </CarouselScroller>
      </Carousel>
    );
  };
  return (
    <LandmarkContext.Provider value={nestedLandmarks}>
      <NavBarContext.Provider value={bar}>
        <NavPiecesContext.Provider value={pieces}>
          <NavBarTravelContext.Provider value={barTravel}>
            {navigation()}
          </NavBarTravelContext.Provider>
        </NavPiecesContext.Provider>
      </NavBarContext.Provider>
    </LandmarkContext.Provider>
  );
}

export interface NavListProps
  extends
    ak.RoleProps<"ul">,
    // The list sets `$gutter` in a navigation with a guide or markers.
    Omit<VariantProps<typeof navList>, "$gutter"> {
  /**
   * Renders the list as an `ol` and numbers its links with markers before them,
   * unless `$marker` sets another marker. The numbers start at one in each
   * list. An outermost list, such as the list of a `NavGroup`, makes room for
   * its numbers, and the group label lines up with the links. For the default
   * list of a `Nav`, set `ordered` on the `Nav` instead.
   */
  ordered?: boolean;
}

/**
 * A semantic list for navigation rows. `Nav` creates one by default; use
 * additional lists inside groups and disclosures. In a `NavItem`, it holds the
 * nested links of the item.
 * @example
 * <Nav aria-label="Main" list={<NavList />}>
 *   <NavLink href="/">Home</NavLink>
 * </Nav>
 * @example
 * <Nav aria-label="Docs" $guide="smooth">
 *   <NavItem>
 *     <NavLink href="/examples">Examples</NavLink>
 *     <NavList $marker="bullet">
 *       <NavLink href="/examples/basic">Basic</NavLink>
 *     </NavList>
 *   </NavItem>
 * </Nav>
 */
export function NavList({ ordered, ...props }: NavListProps) {
  const [variantProps, rest] = splitProps(props, navList);
  const context = React.useContext(NavPiecesContext);
  const nested = React.useContext(NavItemContext);
  const $marker = variantProps.$marker ?? (ordered ? "counter" : "none");
  // A marker enables pieces for this list's links. CSS can still hide markers
  // in nested lists.
  const active = context.pieces || $marker !== "none";
  const markers = context.markers || $marker !== "none";
  const { guided, guide, marker, guideBar } = context;
  const pieces = React.useMemo<NavPiecesContextValue>(
    () => ({ pieces: active, markers, guided, guide, marker, guideBar }),
    [active, markers, guided, guide, marker, guideBar],
  );
  return (
    <NavPiecesContext.Provider value={pieces}>
      {/* Links in a new level render their own list items again. */}
      <NavItemContext.Provider value={false}>
        <ak.Role.ul
          render={ordered ? <ol /> : undefined}
          {...navList.jsx({
            ...variantProps,
            $marker,
            // An outermost list with numbers makes room for them, also in a
            // navigation without markers.
            $gutter: (context.pieces || $marker === "counter") && !nested,
          })}
          {...rest}
        />
      </NavItemContext.Provider>
    </NavPiecesContext.Provider>
  );
}

export interface NavItemProps
  extends ak.RoleProps<"li">, VariantProps<typeof navItem> {}

/**
 * A list item that holds a `NavLink` and the `NavList` of its nested links,
 * which always show. The link inside renders without its own list item. Use a
 * `NavDisclosure` for nested links that collapse. With a guide, the link after
 * the item bends out of its nested list, so render the item with its `NavList`.
 * Set `$deepEnd` when the nested list ends with another `NavItem`.
 * @example
 * <Nav aria-label="Docs" $guide="smooth">
 *   <NavItem>
 *     <NavLink href="/usage">Usage</NavLink>
 *     <NavList>
 *       <NavLink href="/usage/basic">Basic example</NavLink>
 *     </NavList>
 *   </NavItem>
 * </Nav>
 */
export function NavItem(props: NavItemProps) {
  const [variantProps, rest] = splitProps(props, navItem);
  return (
    <NavItemContext.Provider value={true}>
      <ak.Role.li {...navItem.jsx(variantProps)} {...rest} />
    </NavItemContext.Provider>
  );
}

export interface NavLinkGuideProps
  extends
    React.ComponentProps<"span">,
    // The `$guide` variant of the navigation sets the shape of the bends.
    Omit<VariantProps<typeof navLinkGuide>, "$bend"> {}

/**
 * Guide piece created by `NavLink` in a `Nav` with `$guide`. It draws the bend
 * from the previous link and the line along its own link, and stays hidden from
 * assistive technology. The `guide` prop of `Nav` and `NavLink` passes props to
 * it.
 * @example
 * <Nav aria-label="Docs" $guide="smooth" guide={<NavLinkGuide $line="dashed" />}>
 *   <NavLink href="/install">Install</NavLink>
 * </Nav>
 */
export function NavLinkGuide(props: NavLinkGuideProps) {
  const [variantProps, rest] = splitProps(props, navLinkGuide);
  return <span aria-hidden {...navLinkGuide.jsx(variantProps)} {...rest} />;
}

export interface NavLinkMarkerProps
  extends React.ComponentProps<"span">, VariantProps<typeof navLinkMarker> {}

/**
 * Marker created by `NavLink` in a `Nav` or a `NavList` with a marker: a number
 * or a dot before the link, hidden from assistive technology. The `marker` prop
 * of `Nav` and `NavLink` passes props to it.
 * @example
 * <Nav aria-label="Steps" ordered marker={<NavLinkMarker $layer="brand" />}>
 *   <NavLink href="/install">Install</NavLink>
 * </Nav>
 */
export function NavLinkMarker(props: NavLinkMarkerProps) {
  const [variantProps, rest] = splitProps(props, navLinkMarker);
  const parts = React.useContext(NavLinkPartsContext);
  const ref = useMergeRefs(parts?.markerRef, rest.ref);
  return (
    <span
      aria-hidden
      {...navLinkMarker.jsx({ $glide: parts?.glide, ...variantProps })}
      {...rest}
      ref={ref}
    />
  );
}

export interface NavLinkBarProps
  extends ak.RoleProps<"span">, VariantProps<typeof navLinkBar> {}

/**
 * Checks whether a bar follows the guide. Only `edge` and `halfway` bars at the
 * start of the row do.
 */
function isGuideBar(variants: VariantProps<typeof navLinkBar>) {
  if (variants.$side === "end") return false;
  if (variants.$offset == null) return true;
  return isNamedBarOffset(variants.$offset);
}

/**
 * A thin bar that marks the current link. Pass it, or its props, to the `bar`
 * prop of `Nav` or `NavLink` so it renders as the link's last child. When the
 * current link of a `Nav` changes without a page load, the bar travels from the
 * old link to the new one. It changes at once with reduced motion or forced
 * colors, and when a scroll area in the `Nav` hides the old or the new bar,
 * such as the open section of a filled `NavDisclosureGroup`. In a `Nav` with
 * `$guide`, the bar draws on the guide, follows its bends, and glides along the
 * guide instead. There, only `$width` applies. Set `$side="end"` or use
 * `"inset"`, a number, or a length as `$offset` to keep the bar off the guide.
 * With `$guide="tree"`, every bar stays off the guide.
 * @example
 * <Nav aria-label="Main" bar={<NavLinkBar $offset="halfway" />}>
 *   <NavLink href="/" currentUrl="/">Home</NavLink>
 *   <NavLink href="/docs">Docs</NavLink>
 * </Nav>
 * @example
 * <Nav aria-label="Docs" $guide="smooth" bar>
 *   <NavLink href="/install" currentUrl="/install">Install</NavLink>
 *   <NavLink href="/usage">Usage</NavLink>
 * </Nav>
 */
export function NavLinkBar(props: NavLinkBarProps) {
  const [variantProps, rest] = splitProps(props, navLinkBar);
  const parts = React.useContext(NavLinkPartsContext);
  const onGuide = !!parts?.guided && isGuideBar(variantProps);
  const barTravel = React.useContext(NavBarTravelContext);
  const plainBarRef = React.useRef<HTMLElement>(null);
  // The navigation measures a bar on the guide to set its range, and travels
  // between the other bars.
  const ref = useMergeRefs(onGuide ? parts?.barRef : plainBarRef, rest.ref);
  const current = !onGuide && !!parts?.current;

  // The bar of the last current link travels to this bar.
  useSafeLayoutEffect(() => {
    if (!barTravel) return;
    if (!current) return;
    return barTravel.addCurrent(plainBarRef);
  }, [barTravel, current]);

  if (parts && onGuide) {
    const { $width, className, style } = variantProps;
    return (
      <ak.Role.span
        aria-hidden
        // The bar covers the guide, so its curves take the same radius.
        {...navLinkGuideBar.jsx({
          $width,
          $radius: parts.radius,
          $glide: parts.glide,
          className,
          style,
        })}
        {...rest}
        ref={ref}
      />
    );
  }
  return (
    <ak.Role.span
      aria-hidden
      {...navLinkBar.jsx(variantProps)}
      {...rest}
      ref={ref}
    />
  );
}

export interface NavLinkProps
  extends
    ak.RoleProps<"a">,
    // The inset bar's `$width` overrides the `$barWidth` inherited from `Nav`.
    Omit<VariantProps<typeof navLink>, "$barWidth"> {
  /**
   * Current page URL, compared with `href` to set `aria-current="page"` and
   * open ancestor disclosures. Matches the origin and path, ignoring trailing
   * slashes. A hash or query in `href` must also match. No match is computed
   * when omitted.
   */
  currentUrl?: string | URL;
  /**
   * Custom list item element or props around the link. Defaults to an `li`,
   * unless the link is in a `NavItem`, which renders the list item itself. Set
   * `false` for a standalone link or an existing item wrapper. All other props,
   * including `ref` and `render`, belong to the anchor. The default item needs
   * a `NavList` or another `ul`, `ol`, or `menu` parent.
   */
  item?: React.ReactElement | ak.RoleProps<"li"> | false;
  /**
   * Custom guide element or `NavLinkGuide` props, such as an edge color or a
   * line style, for the guide piece of this link. Defaults to the `guide` of
   * the `Nav`.
   */
  guide?: React.ReactElement | NavLinkGuideProps;
  /**
   * Custom marker element or `NavLinkMarker` props, such as color variants, for
   * the marker of this link. Defaults to the `marker` of the `Nav`.
   */
  marker?: React.ReactElement | NavLinkMarkerProps;
  /**
   * A bar that marks the link while current, as `true`, an element, or
   * `NavLinkBar` props. Rendered after the children. Defaults to the `bar` prop
   * of the parent `Nav`; set `false` to omit it. Children of a `render` element
   * replace it, so pass them to the link instead.
   */
  bar?: NavLinkBarValue;
  /**
   * The link text, rendered in a `NavLinkLabel` with the same `text` when
   * `children` is omitted, so a current link in a horizontal navigation turns
   * heavier without moving the links after it. Ignored when `children` is set;
   * pass `text` to the `NavLinkLabel` among the children instead.
   */
  text?: string;
}

/**
 * A navigation link with a list item wrapper. Pass `currentUrl` to mark the
 * current page and open its ancestor disclosures.
 * @example
 * <Nav aria-label="Main">
 *   <NavLink href="/docs" currentUrl="/docs">Docs</NavLink>
 * </Nav>
 * @example
 * <Nav aria-label="Main" list={false}>
 *   <NavLink href="/docs" item={false}>Docs</NavLink>
 * </Nav>
 * @example
 * <Nav aria-label="Main" $layout="horizontal">
 *   <NavLink href="/docs" aria-current="page" text="Docs" />
 * </Nav>
 */
export function NavLink({
  currentUrl,
  item,
  bar,
  text,
  guide,
  marker,
  ...props
}: NavLinkProps) {
  const [variantProps, rest] = splitProps(props, navLink);
  const piecesContext = React.useContext(NavPiecesContext);
  const { pieces, markers, guided } = piecesContext;
  const inItem = React.useContext(NavItemContext);
  const guideValue = guide ?? piecesContext.guide;
  const radius = getRenderProps<NavLinkGuideProps>(guideValue)?.$radius;
  const id = React.useId();
  const linkRef = React.useRef<HTMLAnchorElement>(null);
  const barRef = React.useRef<HTMLElement>(null);
  const markerRef = React.useRef<HTMLElement>(null);
  const ref = useMergeRefs(linkRef, rest.ref);
  // Only a link on the guide has pieces for the navigation to measure.
  const guideBar = pieces && guided ? piecesContext.guideBar : undefined;
  const glide = !!guideBar;
  const isCurrent = isCurrentPage(currentUrl, rest.href);
  // Caller aria-current wins. Match ui-selected by treating empty strings and
  // "false" as inactive. Spread props can supply an empty string despite the
  // declared type.
  const ariaCurrent: unknown = Object.hasOwn(rest, "aria-current")
    ? rest["aria-current"]
    : isCurrent;
  const current =
    ariaCurrent != null &&
    ariaCurrent !== false &&
    ariaCurrent !== "" &&
    ariaCurrent !== "false";
  const parts = React.useMemo<NavLinkPartsContextValue>(
    () => ({ guided, radius, glide, current, barRef, markerRef }),
    [guided, radius, glide, current],
  );
  const defaultBar = React.useContext(NavBarContext);
  const barValue = bar ?? defaultBar;
  const barElement = createOptionalRender(
    NavLinkBar,
    barValue === true ? {} : barValue,
  );
  const barProps = barElement?.props;
  const markerValue = marker ?? piecesContext.marker;
  // Skip unused markers to avoid restyling hidden elements. Still render custom
  // replacements that the CSS may not hide.
  const replacesMarker =
    React.isValidElement(markerValue) && markerValue.type !== NavLinkMarker;
  const hasMarker = markers || replacesMarker;
  // Append pieces so earlier-sibling slot selectors still work. Paint the bar
  // over the guide and the marker over both.
  const extras = pieces ? (
    <NavLinkPartsContext.Provider value={parts}>
      {createRender(NavLinkGuide, guideValue)}
      {barElement}
      {hasMarker && createRender(NavLinkMarker, markerValue)}
    </NavLinkPartsContext.Provider>
  ) : (
    barElement && (
      <NavLinkPartsContext.Provider value={parts}>
        {barElement}
      </NavLinkPartsContext.Provider>
    )
  );
  const children =
    rest.children ?? (text == null ? undefined : <NavLinkLabel text={text} />);
  const disclosures = React.useContext(NavDisclosureContext);
  const { descriptionId, context } = useDescriptionRegistry();
  // A caller description replaces the automatic one, so the description text
  // must stay in the link's name.
  const describes = rest["aria-describedby"] == null;

  React.useEffect(() => {
    if (!isCurrent) return;
    for (const disclosure of disclosures) {
      disclosure.show();
    }
  }, [isCurrent, disclosures]);

  // Registration starts observing the marker, so register again when it appears
  // or disappears.
  useSafeLayoutEffect(() => {
    if (!guideBar) return;
    return guideBar.register(id, {
      link: linkRef,
      bar: barRef,
      marker: markerRef,
    });
  }, [guideBar, id, hasMarker]);

  // The bar on the guide covers the current link.
  useSafeLayoutEffect(() => {
    if (!guideBar) return;
    if (!current) return;
    return guideBar.addCurrent(id);
  }, [guideBar, id, current]);

  const link = (
    <DescriptionContext.Provider value={describes ? context : null}>
      <ak.Role.a
        aria-current={isCurrent ? "page" : undefined}
        {...navLink.jsx({
          // The link needs the width override to make room for its child.
          $barWidth:
            barProps?.$offset === "inset" ? barProps.$width : undefined,
          // The guide and marker pieces sit inside the link, so press scaling
          // would pull them out of line with the pieces of the other links.
          $active: pieces ? false : undefined,
          ...variantProps,
        })}
        {...rest}
        ref={ref}
        // An explicit undefined from the caller must not drop the description.
        aria-describedby={rest["aria-describedby"] ?? descriptionId}
      >
        {appendOptionalChild(children, extras)}
      </ak.Role.a>
    </DescriptionContext.Provider>
  );
  if (item === false) return link;
  if (item == null && inItem) return link;
  return createRender(ak.Role.li, item, { children: link });
}

export interface NavSlotProps
  extends ak.RoleProps<"span">, VariantProps<typeof navSlot> {}

/**
 * Renders an icon, badge, avatar, shortcut, thumbnail, or short text in a nav
 * row. All except thumbnails and text inherit the nav's `$slotSize`. A `box`
 * slot after the label takes the line height and the width of what fills it,
 * such as a `Badge`; use `$round` on the badge to keep a count of one or two
 * digits round. A `box` slot before the label keeps the icon size. Put keyboard
 * keys in a `Kbd`: plain keys in a `text` slot, and flat keys or keycaps in a
 * `box` slot. A link with only an icon needs a name from `aria-label`.
 * @example
 * <Nav aria-label="Main">
 *   <NavLink href="/updates">
 *     <NavLinkLabel>Updates</NavLinkLabel>
 *     <NavSlot $kind="box">
 *       <Badge $kind="solid" $round>3</Badge>
 *     </NavSlot>
 *   </NavLink>
 * </Nav>
 */
export function NavSlot(props: NavSlotProps) {
  const [variantProps, rest] = splitProps(props, navSlot);
  return <ak.Role.span {...navSlot.jsx(variantProps)} {...rest} />;
}

export interface NavLinkContentProps
  extends ak.RoleProps<"span">, VariantProps<typeof navLinkContent> {}

/**
 * Wraps the `NavLinkLabel` and `NavLinkDescription` of a `NavLink` and fills
 * the row, so a slot after it sits at the end.
 * @example
 * <Nav aria-label="Main">
 *   <NavLink href="/docs">
 *     <NavLinkContent>
 *       <NavLinkLabel>Docs</NavLinkLabel>
 *       <NavLinkDescription>Guides and examples</NavLinkDescription>
 *     </NavLinkContent>
 *   </NavLink>
 * </Nav>
 */
export function NavLinkContent(props: NavLinkContentProps) {
  const [variantProps, rest] = splitProps(props, navLinkContent);
  return <ak.Role.span {...navLinkContent.jsx(variantProps)} {...rest} />;
}

export interface NavLinkLabelProps
  extends ak.RoleProps<"span">, VariantProps<typeof navLinkLabel> {
  /**
   * The label text, rendered when `children` is omitted. A horizontal
   * navigation shows the label of a current link in a heavier weight only when
   * this is set, because the text reserves the heavier width in advance and
   * keeps the row size. Keep it equal to the visible text of custom `children`.
   */
  text?: string;
}

/**
 * Wraps a link's label so adjacent slots can set its margins. Required when a
 * slot follows the text or uses a named `$size`, such as `xl`.
 * @example
 * <Nav aria-label="Main">
 *   <NavLink href="/updates">
 *     <NavLinkLabel>Updates</NavLinkLabel>
 *     <NavSlot $kind="box">
 *       <Badge $kind="solid" $round>3</Badge>
 *     </NavSlot>
 *   </NavLink>
 * </Nav>
 * @example
 * <Nav aria-label="Repository" $layout="horizontal">
 *   <NavLink href="/issues" aria-current="page">
 *     <NavLinkLabel text="Issues" />
 *   </NavLink>
 * </Nav>
 */
export function NavLinkLabel({
  text,
  children = text,
  ...props
}: NavLinkLabelProps) {
  const [variantProps, rest] = splitProps(props, navLinkLabel);
  return (
    <ak.Role.span
      data-text={text}
      {...navLinkLabel.jsx(variantProps)}
      {...rest}
    >
      {children}
    </ak.Role.span>
  );
}

export interface NavLinkDescriptionProps
  extends ak.RoleProps<"span">, VariantProps<typeof navLinkDescription> {}

/**
 * Renders secondary text under the `NavLinkLabel` of a `NavLink`. The link
 * takes it as its accessible description, so the rest of the link's content,
 * such as the label and a badge, forms its name. A link takes one description;
 * put more secondary text in the same description. A description with its own
 * `id` describes the link only after hydration. Pass `aria-describedby` to the
 * link to describe it with other text; the description then stays in the name.
 * @example
 * <Nav aria-label="Main">
 *   <NavLink href="/docs">
 *     <NavLinkContent>
 *       <NavLinkLabel>Docs</NavLinkLabel>
 *       <NavLinkDescription>Guides and examples</NavLinkDescription>
 *     </NavLinkContent>
 *   </NavLink>
 * </Nav>
 */
export function NavLinkDescription(props: NavLinkDescriptionProps) {
  const [variantProps, rest] = splitProps(props, navLinkDescription);
  const { id, describes } = useDescription(rest.id);
  // A hidden element still describes the link that references it. Hiding it
  // keeps the text out of the link's name, which comes from its content.
  return (
    <ak.Role.span
      aria-hidden={describes || undefined}
      {...navLinkDescription.jsx(variantProps)}
      {...rest}
      id={id}
    />
  );
}

export interface NavGroupProps
  extends ak.GroupProps, VariantProps<typeof navGroup> {}

/**
 * Groups related navigation rows under an optional `NavGroupLabel`. Put its
 * links in a `NavList`.
 * @example
 * <Nav aria-label="Docs" list={false}>
 *   <NavGroup>
 *     <NavGroupLabel>Getting started</NavGroupLabel>
 *     <NavList><NavLink href="/install">Install</NavLink></NavList>
 *   </NavGroup>
 * </Nav>
 */
export function NavGroup(props: NavGroupProps) {
  const [variantProps, rest] = splitProps(props, navGroup);
  return <ak.Group {...navGroup.jsx(variantProps)} {...rest} />;
}

export interface NavGroupLabelProps
  extends ak.GroupLabelProps, VariantProps<typeof navGroupLabel> {}

/**
 * Renders the label of a nav group, padded like a row and with its text
 * starting where the rows' content starts.
 * @example
 * <Nav aria-label="Docs" list={false}>
 *   <NavGroup>
 *     <NavGroupLabel>Getting started</NavGroupLabel>
 *     <NavList><NavLink href="/install">Install</NavLink></NavList>
 *   </NavGroup>
 * </Nav>
 */
export function NavGroupLabel(props: NavGroupLabelProps) {
  const [variantProps, rest] = splitProps(props, navGroupLabel);
  return <ak.GroupLabel {...navGroupLabel.jsx(variantProps)} {...rest} />;
}

export interface NavDisclosureGroupProps
  extends ak.RoleProps<"ul">, VariantProps<typeof navDisclosureGroup> {}

/**
 * A list of `NavDisclosure` sections in a shared frame with dividers between
 * them. It spans the nav's padding. Set `$fill` on it and on the `Nav` to grow
 * the open section into the height of a sidebar.
 * @example
 * <Nav aria-label="Docs" list={false}>
 *   <NavDisclosureGroup>
 *     <NavDisclosure button="Guides">
 *       <NavList><NavLink href="/install">Install</NavLink></NavList>
 *     </NavDisclosure>
 *     <NavDisclosure button="Components">
 *       <NavList><NavLink href="/button">Button</NavLink></NavList>
 *     </NavDisclosure>
 *   </NavDisclosureGroup>
 * </Nav>
 */
export function NavDisclosureGroup(props: NavDisclosureGroupProps) {
  const [variantProps, rest] = splitProps(props, navDisclosureGroup);
  return <ak.Role.ul {...navDisclosureGroup.jsx(variantProps)} {...rest} />;
}

// $slotSize sizes both the disclosure icon and its nested nav slots.
export interface NavDisclosureProps extends Omit<
  DisclosureProps<typeof navDisclosure>,
  "recipe" | "$iconSize"
> {
  /**
   * Button content, a custom element, or `NavDisclosureButton` props. When
   * omitted, children must include the button and content components.
   */
  button?: React.ReactNode | NavDisclosureButtonProps;
  /**
   * Custom content element or `NavDisclosureContent` props. Used when `button`
   * is set; defaults to content containing the children.
   */
  content?: React.ReactElement | NavDisclosureContentProps;
}

function NavDisclosureRoot(props: ak.RoleProps<"li">) {
  // Capture the store before nested providers replace the shared context.
  const disclosure = ak.useDisclosureContext();
  const ancestors = React.useContext(NavDisclosureContext);
  const disclosures = React.useMemo(() => {
    if (!disclosure) return ancestors;
    return [...ancestors, disclosure];
  }, [ancestors, disclosure]);
  return (
    <NavDisclosureContext.Provider value={disclosures}>
      <ak.Role.li {...props} />
    </NavDisclosureContext.Provider>
  );
}

/**
 * Discloses nested nav rows. The transparent root keeps the nav surface
 * visible.
 * @example
 * <Nav aria-label="Docs">
 *   <NavDisclosure button="Getting started">
 *     <NavList><NavLink href="/install">Install</NavLink></NavList>
 *   </NavDisclosure>
 * </Nav>
 * @example
 * <Nav aria-label="Docs">
 *   <NavDisclosure>
 *     <NavDisclosureButton>Getting started</NavDisclosureButton>
 *     <NavDisclosureContent>
 *       <NavList><NavLink href="/install">Install</NavLink></NavList>
 *     </NavDisclosureContent>
 *   </NavDisclosure>
 * </Nav>
 */
export function NavDisclosure({
  button,
  content,
  ...props
}: NavDisclosureProps) {
  return (
    <Disclosure
      recipe={navDisclosure}
      {...props}
      button={createOptionalRender(NavDisclosureButton, button)}
      content={createRender(NavDisclosureContent, content)}
      render={<NavDisclosureRoot render={props.render} />}
    />
  );
}

// The button content box clips, so a bar inside it could never show. Nav rows
// stack vertically, where control separators don't show.
export interface NavButtonProps extends Omit<
  ButtonProps<typeof navButton>,
  "recipe" | "bar" | "separator"
> {}

/**
 * Renders a standalone nav row. Use `NavSlot` for its icon, badge, avatar, or
 * shortcut, `NavButtonContent` for its label, and the `render` prop for a row
 * that should be an anchor.
 * @example
 * <NavButton render={<a href="/docs" />}>
 *   <NavButtonContent>Docs</NavButtonContent>
 * </NavButton>
 */
export function NavButton(props: NavButtonProps) {
  return <Button recipe={navButton} {...props} />;
}

export interface NavButtonContentProps extends ak.RoleProps<"span"> {}

/**
 * The label of a nav row.
 * @example
 * <NavButton render={<a href="/updates" />}>
 *   <NavButtonContent>Updates</NavButtonContent>
 *   <NavSlot $kind="box">
 *     <Badge $kind="solid" $round>3</Badge>
 *   </NavSlot>
 * </NavButton>
 */
export function NavButtonContent(props: NavButtonContentProps) {
  const [variantProps, rest] = splitProps(props, navButtonContent);
  return <ak.Role.span {...navButtonContent.jsx(variantProps)} {...rest} />;
}

export interface NavDisclosureButtonProps extends Omit<
  DisclosureButtonProps<typeof navDisclosureButton>,
  "recipe"
> {}

/**
 * Renders the button of a `NavDisclosure`. Its `icon` leads the label on the
 * nav's icon column. With an explicit `label`, children follow it, such as a
 * `NavSlot` with a count. The indicator defaults to `chevron-right-end` with an
 * icon and `chevron-right-start` without one.
 * @example
 * <Nav aria-label="Docs">
 *   <NavDisclosure
 *     button={
 *       <NavDisclosureButton label="Guides">
 *         <NavSlot $kind="box">
 *           <Badge $kind="solid" $round>3</Badge>
 *         </NavSlot>
 *       </NavDisclosureButton>
 *     }
 *   >
 *     <NavList><NavLink href="/install">Install</NavLink></NavList>
 *   </NavDisclosure>
 * </Nav>
 */
export function NavDisclosureButton({
  label,
  icon,
  indicator = isRenderable(icon) ? "chevron-right-end" : "chevron-right-start",
  ...props
}: NavDisclosureButtonProps) {
  const labelProps =
    label === undefined && isRenderable(props.children)
      ? { children: props.children }
      : label;
  const labelEl = createOptionalRender(DisclosureButtonLabel, labelProps);
  return (
    <DisclosureButton
      recipe={navDisclosureButton}
      icon={icon}
      indicator={indicator}
      {...props}
      label={
        labelEl
          ? React.cloneElement(labelEl, {
              children: (
                <NavButtonContent>{labelEl.props.children}</NavButtonContent>
              ),
            })
          : null
      }
    >
      {label !== undefined && props.children}
    </DisclosureButton>
  );
}

export interface NavDisclosureContentProps extends DisclosureContentProps {
  /**
   * Custom body element or `NavDisclosureContentBody` props. Defaults to a
   * `NavDisclosureContentBody` containing the content children.
   */
  body?: React.ReactElement | NavDisclosureContentBodyProps;
}

/**
 * Collapsible navigation rows with a vertical guide enabled by default. Wrap
 * links in a `NavList` inside the content.
 * @example
 * <Nav aria-label="Docs">
 *   <NavDisclosure
 *     button="Getting started"
 *     content={<NavDisclosureContent guide={false} />}
 *   >
 *     <NavList><NavLink href="/install">Install</NavLink></NavList>
 *   </NavDisclosure>
 * </Nav>
 */
export function NavDisclosureContent(props: NavDisclosureContentProps) {
  const body = createRender(NavDisclosureContentBody, props.body);
  return (
    // The guide and the markers of the navigation don't join the rows of a
    // disclosure, so its links keep their plain bars.
    <NavPiecesContext.Provider value={defaultPieces}>
      <DisclosureContent guide {...props} body={body} />
    </NavPiecesContext.Provider>
  );
}

export interface NavDisclosureContentBodyProps extends Omit<
  DisclosureContentBodyProps<typeof navDisclosureContentBody>,
  "recipe"
> {}

/**
 * Aligns nested navigation rows and applies their spacing. Created by
 * `NavDisclosureContent` unless its `body` prop supplies a replacement.
 * @example
 * <Nav aria-label="Docs">
 *   <NavDisclosure
 *     button="Getting started"
 *     content={{ body: <NavDisclosureContentBody /> }}
 *   >
 *     <NavList><NavLink href="/install">Install</NavLink></NavList>
 *   </NavDisclosure>
 * </Nav>
 */
export function NavDisclosureContentBody(props: NavDisclosureContentBodyProps) {
  return <DisclosureContentBody recipe={navDisclosureContentBody} {...props} />;
}
