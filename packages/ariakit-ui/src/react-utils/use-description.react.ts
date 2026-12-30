import * as React from "react";

interface DescriptionContextValue {
  descriptionId?: string;
  defaultDescriptionId: string;
  registerDescription: (id: string) => () => void;
}

/**
 * Lets an element describe itself by a description nested in its content, which
 * then leaves the element's name.
 */
export const DescriptionContext =
  React.createContext<DescriptionContextValue | null>(null);

/**
 * Tracks the description that registers through a `DescriptionContext` provider
 * with the returned `context`. Returns the id that the described element should
 * reference in `aria-describedby`.
 */
export function useDescriptionRegistry() {
  const defaultDescriptionId = React.useId();
  // The server can't know whether a description follows. Assume its default ID
  // to keep it out of the accessible name before hydration.
  const [descriptionId, setDescriptionId] = React.useState<string | undefined>(
    defaultDescriptionId,
  );
  const hasDescriptionRef = React.useRef(false);

  const registerDescription = React.useCallback((id: string) => {
    hasDescriptionRef.current = true;
    setDescriptionId(id);
    return () => {
      setDescriptionId((current) => (current === id ? undefined : current));
    };
  }, []);

  const context = React.useMemo(
    () => ({ descriptionId, defaultDescriptionId, registerDescription }),
    [descriptionId, defaultDescriptionId, registerDescription],
  );

  // Child effects register descriptions first, so it's safe to drop a dangling
  // reference now.
  React.useEffect(() => {
    if (hasDescriptionRef.current) return;
    setDescriptionId(undefined);
  }, []);

  return { descriptionId, context };
}

/**
 * Registers a description with the nearest `DescriptionContext`. Returns its id
 * and whether the described element references it. A hidden element still
 * describes the element that references it, so hiding it while it describes
 * keeps the text out of the name, which comes from the content.
 */
export function useDescription(id?: string) {
  const context = React.useContext(DescriptionContext);
  const defaultId = React.useId();
  const descriptionId = id ?? context?.defaultDescriptionId ?? defaultId;
  const registerDescription = context?.registerDescription;

  React.useEffect(() => {
    if (!registerDescription) return;
    return registerDescription(descriptionId);
  }, [registerDescription, descriptionId]);

  return {
    id: descriptionId,
    describes: context?.descriptionId === descriptionId,
  };
}

/**
 * Connects an element to a description nested in it. Give `describedBy` to the
 * element's `aria-describedby`, and give `context` to a `DescriptionContext`
 * provider around the description. The caller's ids follow the description's.
 */
export function useDescribedBy(ariaDescribedBy?: string) {
  const { descriptionId, context } = useDescriptionRegistry();
  const describedBy =
    [descriptionId, ariaDescribedBy].filter(Boolean).join(" ") || undefined;
  return { describedBy, context };
}

export interface UseLabelDescriptionProps {
  id?: string;
  "aria-describedby"?: string;
}

/**
 * Connects an input to the label that wraps it and to a description inside that
 * label. Give `id` to the label's `htmlFor` and to the input, give
 * `describedBy` to the input's `aria-describedby`, and give `context` to a
 * `DescriptionContext` provider around the label.
 */
export function useLabelDescription(props: UseLabelDescriptionProps) {
  const defaultId = React.useId();
  const { describedBy, context } = useDescribedBy(props["aria-describedby"]);
  // Associate the label explicitly. Dragon and Voice Control can miss a label
  // that only wraps its input.
  const id = props.id ?? defaultId;
  return { id, describedBy, context };
}
