import { chain } from "@ariakit/utils";
import {
  createContext,
  createRenderEffect,
  createSignal,
  useContext,
} from "solid-js";

type Register = (element: HTMLElement) => () => void;
export const NestedDialogsContext = createContext<Register | null>(null);

/** Register an open dialog with all ancestors, including across portals. */
export function useNestedDialogs(content: () => HTMLElement | null) {
  const parent = useContext(NestedDialogsContext);
  const [dialogs, setDialogs] = createSignal<HTMLElement[]>([], {
    ownedWrite: true,
  });

  const register: Register = (node) => {
    setDialogs((nodes) => [...nodes, node]);
    return chain(parent?.(node), () => {
      setDialogs((nodes) => nodes.filter((element) => element !== node));
    });
  };

  createRenderEffect(content, (node) => {
    return node ? parent?.(node) : undefined;
  });

  return { dialogs, register };
}
