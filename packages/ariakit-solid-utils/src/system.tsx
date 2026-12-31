import { dynamic } from "@solidjs/web";
import type { ValidComponent } from "@solidjs/web";
import { dynamicComponent, isStatic, omit, untrack } from "solid-js";
import type { Props } from "./types.ts";

/**
 * Renders a tag or a substitute component inside an optional lazy wrapper. The
 * wrapper must own the content so descendants can read its context.
 */
export function createInstance<T extends ValidComponent>(
  Type: T,
  props: Props<T>,
) {
  // Inspecting a merge view can read a reactive spread while locating the key.
  const staticRender = untrack(() => isStatic(props, "render"));
  const staticWrapper = untrack(() => isStatic(props, "wrapInstance"));
  const Render = dynamic(() => props.render ?? Type, { static: staticRender });

  // A spread may gain keys later. Only skip filtering and the second dynamic
  // mount when Solid can prove both options are permanently absent.
  if (
    staticRender &&
    staticWrapper &&
    untrack(() => !("render" in props) && !("wrapInstance" in props))
  ) {
    return <Render {...props} />;
  }

  const rest = omit(props, "render", "wrapInstance");
  const renderContent = () => <Render {...rest} />;
  const Element = dynamicComponent(
    () => {
      const wrap = props.wrapInstance;
      return wrap ? () => wrap(renderContent) : renderContent;
    },
    { static: staticWrapper },
  );

  return <Element />;
}
