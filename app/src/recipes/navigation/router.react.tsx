import type { NavLinkProps } from "@ariakit/ui/components/nav.ariakit.react";
import { NavLink } from "@ariakit/ui/components/nav.ariakit.react";
import type { TablerIcon } from "@tabler/icons-react";
import type { ReactNode } from "react";
import { createContext, useContext, useState } from "react";
import {
  createMemoryRouter,
  RouterProvider,
  useLinkClickHandler,
  useLocation,
} from "react-router";

export interface RouterNavLinkProps extends NavLinkProps {
  /** The route that the link navigates to. */
  to: string;
}

/**
 * Converts a memory router path to a fragment so a new tab opens this page. The
 * server doesn't handle the router's paths.
 */
function getFragment(path: string) {
  return `#${path.slice(1)}`;
}

/** A `NavLink` that navigates with React Router, without a page load. */
export function RouterNavLink({ to, onClick, ...props }: RouterNavLinkProps) {
  const { pathname } = useLocation();
  const handleClick = useLinkClickHandler(to);
  return (
    <NavLink
      href={getFragment(to)}
      currentUrl={getFragment(pathname)}
      {...props}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented) return;
        handleClick(event);
      }}
    />
  );
}

export interface RouterNavIconProps {
  /** The route of the link that has the icon. */
  to: string;
  icon: TablerIcon;
  /**
   * Replaces the icon while the link is current, such as its filled version.
   */
  currentIcon?: TablerIcon;
}

/**
 * The icon of a `RouterNavLink`, which can change while the link is current.
 */
export function RouterNavIcon({
  to,
  icon,
  currentIcon = icon,
}: RouterNavIconProps) {
  const { pathname } = useLocation();
  const Icon = pathname === to ? currentIcon : icon;
  return <Icon aria-hidden />;
}

// The examples render the same content on every route.
const ContentContext = createContext<ReactNode>(null);

function Content() {
  return useContext(ContentContext);
}

const routes = [{ path: "*", Component: Content }];

export interface ExampleRouterProps {
  /** The route of the current link before any navigation. */
  initialPath: string;
  children?: ReactNode;
}

/**
 * Provides a React Router with memory history, so the route stays in the
 * example and the page URL doesn't change.
 */
export function ExampleRouter({ initialPath, children }: ExampleRouterProps) {
  const [router] = useState(() =>
    createMemoryRouter(routes, { initialEntries: [initialPath] }),
  );
  return (
    <ContentContext.Provider value={children}>
      <RouterProvider router={router} />
    </ContentContext.Provider>
  );
}
