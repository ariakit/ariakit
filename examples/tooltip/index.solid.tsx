import * as Ariakit from "@ariakit/solid";
import "./style.css";

export default function Example() {
  return (
    <Ariakit.TooltipProvider>
      <Ariakit.TooltipAnchor<"a">
        class="link"
        render={(props) => (
          <a {...props} href="https://ariakit.com/components/tooltip" />
        )}
      >
        Tooltip
      </Ariakit.TooltipAnchor>
      <Ariakit.Tooltip class="tooltip">
        https://ariakit.com/components/tooltip
      </Ariakit.Tooltip>
    </Ariakit.TooltipProvider>
  );
}
