import "./style.css";
import { TooltipAnchor } from "./tooltip-anchor.solid.tsx";

export default function Example() {
  const href = "https://ariakit.com/examples/tooltip-framer-motion";
  return (
    <TooltipAnchor
      class="link"
      description={href}
      render={(props) => <a {...props} href={href} />}
    >
      Tooltip with Motion
    </TooltipAnchor>
  );
}
