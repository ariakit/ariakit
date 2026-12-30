/** @jsxImportSource react */
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { Role } from "../../../ariakit-react-components/src/role/role.tsx";
import type { RoleProps } from "../../../ariakit-react-components/src/role/role.tsx";

const renderButton: RoleProps<"button">["render"] = (props) => (
  <button {...props} data-render="" />
);
const wrap: RoleProps<"button">["wrapElement"] = (element) => (
  <span>{element}</span>
);

export function reactRole(wrapped: boolean) {
  function button(index: number, version: number) {
    if (!wrapped) {
      return (
        <Role.button
          key={index}
          type="button"
          data-index={index}
          aria-pressed={version % 2 ? "true" : "false"}
          title={version % 2 ? "Selected" : "Select"}
        >
          {`Button ${index}.${version}`}
        </Role.button>
      );
    }
    return (
      <Role.button
        key={index}
        type="button"
        data-index={index}
        aria-pressed={version % 2 ? "true" : "false"}
        title={version % 2 ? "Selected" : "Select"}
        render={renderButton}
        wrapElement={wrap}
      >
        {`Button ${index}.${version}`}
      </Role.button>
    );
  }

  return (host: HTMLElement, rows: number[]) => {
    const root = createRoot(host);
    function update(version: number) {
      flushSync(() => {
        root.render(rows.map((index) => button(index, version)));
      });
    }
    update(0);
    return { update, dispose: () => root.unmount() };
  };
}
