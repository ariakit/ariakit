import * as Ariakit from "@ariakit/solid";
import { animate } from "motion";
import { createEffect, omit } from "solid-js";

interface TooltipAnchorProps extends Ariakit.TooltipAnchorProps<"a"> {
  description: string;
}

export function TooltipAnchor(props: TooltipAnchorProps) {
  const anchorProps = omit(props, "description");
  const duration = 0.2;
  const tooltip = Ariakit.createTooltipStore({
    hideTimeout: 250,
    animated: duration * 1000,
  });
  const open = Ariakit.useStoreState(tooltip, "open");
  const content = Ariakit.useStoreState(tooltip, "contentElement");

  createEffect(
    () => ({ element: content(), visible: open() }),
    ({ element, visible }) => {
      if (!element) return;
      // Enter and exit toward the resolved placement side.
      const { currentPlacement } = tooltip.getState();
      const y = currentPlacement.startsWith("top") ? -8 : 8;
      const animation = animate(
        element,
        {
          opacity: visible ? [0, 1] : [1, 0],
          y: visible ? [y, 0] : [0, y],
        },
        { duration },
      );
      return () => animation.stop();
    },
  );

  return (
    <Ariakit.TooltipProvider store={tooltip}>
      <Ariakit.TooltipAnchor<"a"> {...anchorProps} />
      <Ariakit.Tooltip gutter={4} unmountOnHide class="tooltip">
        <Ariakit.TooltipArrow />
        {props.description}
      </Ariakit.Tooltip>
    </Ariakit.TooltipProvider>
  );
}
