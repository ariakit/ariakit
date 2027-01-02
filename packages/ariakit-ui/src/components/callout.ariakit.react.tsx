import * as ak from "@ariakit/react";
import {
  IconAlertOctagon,
  IconAlertTriangle,
  IconBulb,
  IconInfoCircle,
  IconMessageReport,
} from "@tabler/icons-react";
import type { VariantProps } from "clava";
import { splitProps } from "clava";
import * as React from "react";
import {
  hasContent,
  isRenderable,
} from "../react-utils/create-render.react.ts";
import {
  callout,
  calloutContent,
  calloutSlot,
  calloutTitle,
} from "../styles/callout.ts";
import type { ColorValues } from "../utils/styles.ts";

interface CalloutTypeInfo {
  layer: ColorValues;
  word: string;
  Icon: React.ComponentType;
}

// The types and their meanings follow GitHub alerts, so Markdown alerts map to
// them one to one.
const calloutTypes = {
  note: { layer: "brand", word: "Note", Icon: IconInfoCircle },
  tip: { layer: "success", word: "Tip", Icon: IconBulb },
  important: {
    layer: "secondary",
    word: "Important",
    Icon: IconMessageReport,
  },
  warning: { layer: "warning", word: "Warning", Icon: IconAlertTriangle },
  caution: { layer: "danger", word: "Caution", Icon: IconAlertOctagon },
} satisfies Record<string, CalloutTypeInfo>;

export type CalloutType = keyof typeof calloutTypes;

const CalloutWordContext = React.createContext<string | undefined>(undefined);

function isCalloutTitle(
  node: React.ReactNode,
): node is React.ReactElement<CalloutTitleProps> {
  return React.isValidElement(node) && node.type === CalloutTitle;
}

export interface CalloutProps
  extends ak.RoleProps<"div">, VariantProps<typeof callout> {
  /**
   * The type of the callout, with the meanings of GitHub alerts:
   * - `note`: information that readers should notice, even when skimming.
   * - `tip`: advice that helps readers do something better or more easily.
   * - `important`: information that readers need to reach their goal.
   * - `warning`: urgent information that needs attention right away to avoid
   *   problems.
   * - `caution`: the risks or negative outcomes of an action.
   *
   * It sets the default `$layer` color, the icon, and a default title that is
   * the type word, such as "Warning". Without a type, the callout is neutral,
   * with no icon and no default title.
   */
  type?: CalloutType;
  /**
   * The icon at the start of the callout. It replaces the icon of the `type`,
   * and `false` hides it. The icon is hidden from assistive technology, so
   * don't put information in it that the text doesn't have.
   */
  icon?: React.ReactNode;
}

/**
 * A static box for a note, a tip, or a warning in a document or an app screen.
 * It holds any content, such as paragraphs, lists, code blocks, links, and
 * buttons. A `type` sets its color, its icon, and a default title. A
 * `CalloutTitle` child with text replaces the default title, and the callout
 * then keeps the type word in a visually hidden text before the content, so
 * screen readers always say the type once. An empty `CalloutTitle` shows the
 * type word itself, also when it's hidden. Put the `CalloutTitle` directly in
 * the callout, so the callout finds it.
 *
 * It renders a `div` with the `note` role, which it keeps with a `render`
 * element. It is not a landmark. To make it one, pass `role="complementary"`
 * and an `aria-label`. It doesn't announce changes, so don't use it for
 * messages that appear after an action.
 * @example
 * <Callout type="warning">
 *   <p>Border widths affect radius math.</p>
 * </Callout>
 * @example
 * <Callout type="caution">
 *   <CalloutTitle render={<h3 />}>Delete the workspace</CalloutTitle>
 *   <p>This removes 12 deployments.</p>
 * </Callout>
 */
export function Callout({ type, icon, ...props }: CalloutProps) {
  const [variantProps, { children, ...rest }] = splitProps(props, callout);
  // Unchecked data can name an inherited key like "constructor". Treat unknown
  // types as neutral.
  const info: CalloutTypeInfo | undefined =
    type && Object.hasOwn(calloutTypes, type) ? calloutTypes[type] : undefined;
  const iconElement =
    icon === undefined && info ? <info.Icon aria-hidden /> : icon;
  const title = React.Children.toArray(children).find(isCalloutTitle);
  // A title without its own text shows the type word, so only a title with text
  // needs the hidden word.
  const customTitle = !!title && hasContent(title.props.children);
  return (
    <ak.Role.div
      role="note"
      {...callout.jsx({
        ...variantProps,
        $layer: variantProps.$layer ?? info?.layer,
      })}
      {...rest}
    >
      {isRenderable(iconElement) && (
        <span aria-hidden {...calloutSlot.jsx()}>
          {iconElement}
        </span>
      )}
      <div {...calloutContent.jsx()}>
        <CalloutWordContext.Provider value={info?.word}>
          {info && !title && <CalloutTitle />}
          {info && customTitle && (
            <ak.VisuallyHidden>{`${info.word}: `}</ak.VisuallyHidden>
          )}
          {children}
        </CalloutWordContext.Provider>
      </div>
    </ak.Role.div>
  );
}

export interface CalloutTitleProps
  extends ak.RoleProps<"p">, VariantProps<typeof calloutTitle> {}

/**
 * The title of a callout. It replaces the default title of the callout type.
 * Without children, it shows the type word, such as "Warning", so
 * `<CalloutTitle render={<h3 />} />` renders the default title as a heading,
 * and `<CalloutTitle $show={false} />` hides it for sighted readers only. It
 * renders a paragraph, so callouts stay out of the heading outline. Pass
 * `render={<h3 />}` when the callout starts a section.
 * @example
 * <Callout type="tip">
 *   <CalloutTitle>Match the card radius</CalloutTitle>
 *   <p>Pass $rounded to keep the corners concentric.</p>
 * </Callout>
 */
export function CalloutTitle(props: CalloutTitleProps) {
  const word = React.useContext(CalloutWordContext);
  const [variantProps, { children, ...rest }] = splitProps(props, calloutTitle);
  return (
    <ak.Role.p {...calloutTitle.jsx(variantProps)} {...rest}>
      {hasContent(children) ? children : word}
    </ak.Role.p>
  );
}
