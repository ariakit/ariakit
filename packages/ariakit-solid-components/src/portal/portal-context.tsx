import { createContext } from "solid-js";

/**
 * The container for descendant portals. Defaults to the document body when
 * there is no parent portal.
 */
export const PortalContext = createContext<HTMLElement | null>(null);
