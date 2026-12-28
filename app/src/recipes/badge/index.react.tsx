import { Badge } from "@ariakit/ui/components/badge.ariakit.react";

export default function Example() {
  return (
    <ul aria-label="Trail guides" className="grid w-64 max-w-full gap-3">
      <li className="flex items-center justify-between gap-3">
        Cedar Falls
        <Badge $layer="success">Published</Badge>
      </li>
      <li className="flex items-center justify-between gap-3">
        West Ridge
        <Badge $layer="warning">In review</Badge>
      </li>
      <li className="flex items-center justify-between gap-3">
        Harbor Loop
        <Badge>Draft</Badge>
      </li>
    </ul>
  );
}
