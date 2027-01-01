import { Role } from "@ariakit/react";
import type { RoleProps } from "@ariakit/react";
import { badge } from "@ariakit/ui/styles/badge";

function Tag(props: RoleProps<"span">) {
  return <Role.span {...badge.jsx({ $size: "lg" })} {...props} />;
}

export default function Example() {
  return (
    <div className="flex flex-wrap gap-2">
      <Tag>MIT License</Tag>
      <Tag
        render={
          <a
            href="https://github.com/ariakit/ariakit"
            className="underline ak-outline ak-outline-brand ui-focus-visible:outline-2"
          />
        }
      >
        GitHub
      </Tag>
    </div>
  );
}
