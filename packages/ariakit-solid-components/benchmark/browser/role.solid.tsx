/** @jsxImportSource @solidjs/web */
import type { HTMLProps } from "@ariakit/solid-utils";
import { render } from "@solidjs/web";
import type { JSX } from "@solidjs/web";
import { createSignal, flush, merge, omit } from "solid-js";
import type { RoleProps } from "../../src/role/role.tsx";
import { Role } from "../../src/role/role.tsx";

function renderButton(props: HTMLProps<"button">) {
  return <button {...props} data-render="" />;
}

function wrap(element: () => JSX.Element) {
  return <span>{element()}</span>;
}

function mount(button: (index: number, version: () => number) => JSX.Element) {
  return (host: HTMLElement, rows: number[]) => {
    const [version, setVersion] = createSignal(0);
    const dispose = render(
      () => rows.map((index) => button(index, version)),
      host,
    );
    flush();

    return {
      update(next: number) {
        setVersion(next);
        flush();
      },
      dispose() {
        dispose();
        flush();
      },
    };
  };
}

export function solidRole(wrapped: boolean) {
  if (!wrapped) {
    return mount((index, version) => (
      <Role.button
        type="button"
        data-index={index}
        aria-pressed={version() % 2 ? "true" : "false"}
        title={version() % 2 ? "Selected" : "Select"}
      >
        {`Button ${index}.${version()}`}
      </Role.button>
    ));
  }

  return mount((index, version) => (
    <Role.button
      type="button"
      data-index={index}
      aria-pressed={version() % 2 ? "true" : "false"}
      title={version() % 2 ? "Selected" : "Select"}
      render={renderButton}
      wrapInstance={wrap}
    >
      {`Button ${index}.${version()}`}
    </Role.button>
  ));
}

interface Input {
  "data-index": number;
  pressed: boolean;
  title: string | undefined;
  children: string;
}

function compose(project: (props: Input) => RoleProps<"button">) {
  const Button = (props: Input) => {
    const result = project(props);
    return <Role.button {...result} />;
  };

  return mount((index, version) => (
    <Button
      data-index={index}
      pressed={version() % 2 === 1}
      title={version() % 2 ? "Selected" : undefined}
    >
      {`Button ${index}.${version()}`}
    </Button>
  ));
}

export const mergeOmit = compose((props) =>
  merge(omit(props, "pressed"), {
    type: "button" as const,
    get title() {
      return props.title ?? "Select";
    },
    get "aria-pressed"(): "true" | "false" {
      return props.pressed ? "true" : "false";
    },
  }),
);

// Two hooks can each consume options and pass a live view to the next one.
export const chained = compose((props) => {
  const titled = merge(omit(props, "title"), {
    get title() {
      return props.title ?? "Select";
    },
  });

  return merge(omit(titled, "pressed"), {
    type: "button" as const,
    get "aria-pressed"(): "true" | "false" {
      return titled.pressed ? "true" : "false";
    },
  });
});

// This can only forward the keys known ahead of time.
export const getters = compose((props) => ({
  type: "button",
  get title() {
    return props.title ?? "Select";
  },
  get "aria-pressed"(): "true" | "false" {
    return props.pressed ? "true" : "false";
  },
  get "data-index"() {
    return props["data-index"];
  },
  get children() {
    return props.children;
  },
}));
