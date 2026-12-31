/** @jsxImportSource react */
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { Role } from "../../../ariakit-react-components/src/role/role.tsx";
import type {
  RenderProp,
  WrapElement,
} from "../../../ariakit-react-utils/src/types.ts";

function renderButton(props: Parameters<RenderProp>[0]) {
  return <button {...props} data-render="" />;
}

function wrap(element: Parameters<WrapElement>[0]) {
  return <span>{element}</span>;
}

export function reactRole(wrapped: boolean) {
  const button = (index: number, version: number) => {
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
  };

  return (host: HTMLElement, rows: number[]) => {
    const root = createRoot(host);

    const update = (version: number) => {
      flushSync(() => {
        root.render(rows.map((index) => button(index, version)));
      });
    };

    update(0);
    return { update, dispose: () => root.unmount() };
  };
}
