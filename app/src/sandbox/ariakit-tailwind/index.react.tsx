import "./style.css";
import { cx } from "clava";
import type { ComponentProps, ReactNode } from "react";
import { useId } from "react";

interface LayerProps extends ComponentProps<"section"> {
  label?: ReactNode;
}

function Layer({ label, children, ...props }: LayerProps) {
  const id = useId();
  label =
    label ??
    (children
      ? /ak-(?:layer|state)-\S+/.exec(props.className ?? "")?.[0]
      : (/ak-(?:layer|state)[a-z-]*-(\d+)/.exec(props.className ?? "")?.[1] ??
        /ak-(?:layer|state)-([\w-[\]#]+)/.exec(props.className ?? "")?.[1] ??
        /ak-text[a-z-]*-(\d+)/.exec(props.className ?? "")?.[1]));
  return (
    <section
      aria-labelledby={label ? id : undefined}
      {...props}
      className={cx("flex font-mono gap-(--ak-frame-padding)", props.className)}
    >
      {label != null && <div id={id}>{label}</div>}
      {children}
    </section>
  );
}

interface CellProps extends LayerProps {}

function Cell(props: CellProps) {
  return (
    <Layer
      {...props}
      className={cx(
        "ak-layer ak-frame ak-frame-p-1 ak-frame-border",
        props.className,
      )}
    />
  );
}

// Full class names, so Tailwind finds them in the source. Each button is a line
// and an 8px padding, so the frame estimates its half height exactly.
// https://github.com/ariakit/ariakit/issues/8629
const NESTED_RADII = [
  { parent: "ak-frame-xl/2", button: "ak-frame-xl/2" },
  { parent: "ak-frame-xl/4", button: "ak-frame-xl/2" },
  { parent: "ak-frame-xl/6", button: "ak-frame-xl/2" },
  {
    parent: "ak-frame-xl ak-frame-p-[15px] ak-frame-border",
    button: "ak-frame-xl/2",
  },
  { parent: "ak-frame-3xl/2", button: "ak-frame-xl/2" },
  { parent: "ak-frame-3xl/4", button: "ak-frame-xl/2" },
  { parent: "ak-frame-xl/2", button: "ak-frame-full/2" },
  { parent: "ak-frame-xl/4", button: "ak-frame-full/2" },
  { parent: "ak-frame-[28px]/2", button: "ak-frame-full/2" },
  { parent: "ak-frame-[28px]/4", button: "ak-frame-full/2" },
  { parent: "ak-frame-[28px]/6", button: "ak-frame-full/2" },
  { parent: "ak-frame-full/2", button: "ak-frame-lg/2" },
  { parent: "ak-frame-full/6", button: "ak-frame-lg/2" },
];

function NestedRadii() {
  return (
    <div className="flex flex-wrap items-start gap-4">
      {NESTED_RADII.map(({ parent, button }) => (
        <Layer
          key={`${parent} ${button}`}
          label={`${parent} > ${button}`}
          className={cx("ak-layer ak-frame flex-col", parent)}
        >
          <Layer
            label="button"
            className={cx("ak-layer ak-layer-darken-10 ak-frame", button)}
          />
        </Layer>
      ))}
    </div>
  );
}

function Layers() {
  return (
    <>
      <Layer
        label="ak-text-l-<number>"
        className="ak-layer ak-frame ak-frame-p-1 ak-frame-border flex-col"
      >
        <Layer className="flex-wrap items-start">
          <Cell className="*:ak-text *:ak-text-l-0" />
          <Cell className="*:ak-text *:ak-text-l-10" />
          <Cell className="*:ak-text *:ak-text-l-20" />
          <Cell className="*:ak-text *:ak-text-l-30" />
          <Cell className="*:ak-text *:ak-text-l-40" />
          <Cell className="*:ak-text *:ak-text-l-50" />
          <Cell className="*:ak-text *:ak-text-l-60" />
          <Cell className="*:ak-text *:ak-text-l-70" />
          <Cell className="*:ak-text *:ak-text-l-80" />
          <Cell className="*:ak-text *:ak-text-l-90" />
          <Cell className="*:ak-text *:ak-text-l-100" />
        </Layer>
      </Layer>
      <Layer
        label="ak-text-<number>"
        className="ak-layer ak-frame ak-frame-p-1 ak-frame-border flex-col"
      >
        <Layer className="flex-wrap items-start">
          <Cell className="*:ak-text *:ak-text-0" />
          <Cell className="*:ak-text *:ak-text-10" />
          <Cell className="*:ak-text *:ak-text-20" />
          <Cell className="*:ak-text *:ak-text-30" />
          <Cell className="*:ak-text *:ak-text-40" />
          <Cell className="*:ak-text *:ak-text-50" />
          <Cell className="*:ak-text *:ak-text-60" />
          <Cell className="*:ak-text *:ak-text-70" />
          <Cell className="*:ak-text *:ak-text-80" />
          <Cell className="*:ak-text *:ak-text-90" />
          <Cell className="*:ak-text *:ak-text-100" />
        </Layer>
      </Layer>
      <Layer
        label="ak-layer-<number>"
        className="ak-layer ak-frame ak-frame-cover ak-frame-border flex-col"
      >
        <Layer className="ak-layer ak-frame ak-frame-cover ak-frame-border ak-frame-row">
          <Cell className="ak-layer-0 *:ak-text *:ak-text-red-600" />
          <Cell className="ak-layer-10 *:ak-text *:ak-text-green-600" />
          <Cell className="ak-layer-20 *:ak-text *:ak-text-blue-600" />
          <Cell className="ak-layer-30 *:ak-text *:ak-text-pink-600" />
          <Cell className="ak-layer-40 *:ak-text *:ak-text-blue-600 *:ak-text-complementary" />
          <Cell className="ak-layer-50 ak-ink-0" />
          <Cell className="ak-layer-60" />
          <Cell className="ak-layer-70" />
          <Cell className="ak-layer-80" />
          <Cell className="ak-layer-90" />
          <Cell className="ak-layer-100" />
        </Layer>
      </Layer>
      <Layer
        label="ak-state-<number>"
        className="ak-layer ak-frame ak-frame-cover ak-frame-border flex-col"
      >
        <Layer className="ak-layer ak-frame ak-frame-cover ak-frame-border ak-frame-row">
          <Cell className="ak-state-0 *:ak-text *:ak-text-red-600" />
          <Cell className="ak-state-10 *:ak-text *:ak-text-green-600" />
          <Cell className="ak-state-20 *:ak-text *:ak-text-blue-600" />
          <Cell className="ak-state-30 *:ak-text *:ak-text-pink-600" />
          <Cell className="ak-state-40 *:ak-text *:ak-text-blue-600 *:ak-text-complementary" />
          <Cell className="ak-state-50 ak-ink-0" />
          <Cell className="ak-state-60" />
          <Cell className="ak-state-70" />
          <Cell className="ak-state-80" />
          <Cell className="ak-state-90" />
          <Cell className="ak-state-100" />
        </Layer>
      </Layer>
      {/*
       * The ink amount inherits through nested layers. Each nested layer clamps
       * it to its own readable floor, and ak-ink-100 restores full strength.
       */}
      <Layer
        label="ak-ink-<number> inherits"
        className="ak-layer ak-ink-70 ak-frame ak-frame-cover ak-frame-border flex-col"
      >
        <Layer className="ak-layer ak-frame ak-frame-cover ak-frame-border ak-frame-row">
          <Cell label="inherited" />
          <Cell label="ak-ink-100" className="ak-ink-100" />
          <Cell label="ak-ink-0" className="ak-ink-0" />
          <Cell label="ak-layer-blue-600" className="ak-layer-blue-600" />
          <Cell
            label="ak-layer-blue-600 ak-ink-100"
            className="ak-layer-blue-600 ak-ink-100"
          />
          <Cell label="ak-layer-20" className="ak-layer-20" />
        </Layer>
      </Layer>
      <Layer
        label="ak-layer-invert"
        className="ak-layer ak-layer-l-[calc(1-l)] ak-layer-min-25 ak-frame ak-frame-full/1 ak-frame-force ak-frame-border ak-edge-min-c-30 ak-edge-raw *:ak-text"
      />
      <Layer
        label="ak-layer-darken-<number>"
        className="ak-layer ak-layer-min-70 ak-frame ak-frame-cover ak-frame-border flex-col border-t-0"
      >
        <Layer className="ak-layer ak-frame ak-frame-cover ak-frame-border ak-frame-row">
          <Layer className="ak-layer ak-layer-darken-0 ak-frame ak-frame-p-1 ak-frame-bordering" />
          <Layer className="ak-layer ak-layer-darken-10 ak-frame ak-frame-p-1 ak-frame-bordering" />
          <Layer className="ak-layer ak-layer-darken-20 ak-frame ak-frame-p-1 ak-frame-bordering-4 ak-edge-lighten-100 ak-edge-50" />
          <Layer className="ak-layer ak-layer-darken-30 ak-frame ak-frame-p-1 ak-frame-bordering ak-edge-saturate-60 ak-edge-raw" />
          <Layer className="ak-layer ak-layer-darken-40 ak-frame ak-frame-p-1 ak-frame-bordering" />
          <Layer className="ak-layer ak-layer-darken-50 ak-frame ak-frame-p-1 ak-frame-bordering" />
          <Layer className="ak-layer ak-layer-darken-60 ak-frame ak-frame-p-1 ak-frame-bordering" />
          <Layer className="ak-layer ak-layer-darken-70 ak-frame ak-frame-p-1 ak-frame-bordering" />
          <Layer className="ak-layer ak-layer-darken-80 ak-frame ak-frame-p-1 ak-frame-bordering" />
          <Layer className="ak-layer ak-layer-darken-90 ak-frame ak-frame-p-1 ak-frame-bordering" />
          <Layer className="ak-layer ak-layer-darken-100 ak-frame ak-frame-p-1 ak-frame-bordering" />
        </Layer>
      </Layer>
      <Layer
        label="ak-layer-lighten-<number>"
        className="ak-layer ak-layer-max-30 ak-frame ak-frame-ring-2 ak-frame-p-1 flex-col ak-edge-blue-600 ak-edge-20"
      >
        <Layer className="ak-layer ak-frame ak-frame-cover ak-frame-border-4 ak-frame-row ak-edge-blue ak-edge-vivid ak-edge-raw ak-edge-push-30">
          <Layer className="ak-layer ak-layer-lighten-0 ak-frame ak-frame-p-1 ak-frame-ring ak-frame-cover ak-edge-40" />
          <Layer className="ak-layer ak-layer-lighten-10 ak-frame ak-frame-p-1 ak-frame-bordering" />
          <Layer className="ak-layer ak-layer-lighten-20 ak-frame ak-frame-p-1 ak-frame-bordering" />
          <Layer className="ak-layer ak-layer-lighten-30 ak-frame ak-frame-p-1 ak-frame-bordering" />
          <Layer className="ak-layer ak-layer-lighten-40 ak-frame ak-frame-p-1 ak-frame-bordering" />
          <Layer className="ak-layer ak-layer-lighten-50 ak-frame ak-frame-p-1 ak-frame-bordering" />
          <Layer className="ak-layer ak-layer-lighten-60 ak-frame ak-frame-p-1 ak-frame-bordering" />
          <Layer className="ak-layer ak-layer-lighten-70 ak-frame ak-frame-p-1 ak-frame-bordering" />
          <Layer className="ak-layer ak-layer-lighten-80 ak-frame ak-frame-p-1 ak-frame-bordering" />
          <Layer className="ak-layer ak-layer-lighten-90 ak-frame ak-frame-p-1 ak-frame-bordering" />
          <Layer className="ak-layer ak-layer-lighten-100 ak-frame ak-frame-p-1 ak-frame-bordering ak-frame-m-1" />
        </Layer>
      </Layer>
      <Layer
        label="ak-layer-push-<number>"
        className="ak-layer ak-frame ak-frame-p-1 -ak-frame-m-2 ak-frame-border-4 flex-col my-0"
      >
        <Layer className="ak-layer ak-frame ak-frame-p-1 ak-frame-ring ak-frame-row ak-edge-blue-600 ak-edge-raw">
          <Layer className="ak-layer ak-layer-push-0 ak-frame ak-frame-p-1 ak-frame-ring ak-frame-cover ak-frame-m-1 ak-edge-20" />
          <Cell className="ak-layer-push-10 *:ak-text *:ak-text-blue-200" />
          <Cell className="ak-layer-push-20 *:ak-text *:ak-text-warm-50 *:ak-text-saturate-40" />
          <Cell className="ak-layer-push-30 *:ak-text *:ak-text-lighten-80" />
          <Cell className="ak-layer-push-40 *:ak-text *:ak-text-darken-80" />
          <Cell className="ak-layer-push-50" />
          <Cell className="ak-layer-push-60" />
          <Cell className="ak-layer-push-70" />
          <Cell className="ak-layer-push-80" />
          <Cell className="ak-layer-push-90" />
          <Cell className="ak-layer-push-100" />
        </Layer>
      </Layer>
      <Layer
        label="ak-layer-contrast-<number>"
        className="ak-layer ak-frame ak-frame-cover ak-frame-border flex-col"
      >
        <Layer className="ak-layer ak-frame ak-frame-cover ak-frame-border ak-frame-row">
          <Cell className="ak-layer-contrast ak-layer-contrast-0 ak-layer-blue-600" />
          <Cell className="ak-layer-contrast ak-layer-contrast-10 ak-layer-blue-600" />
          <Cell className="ak-layer-contrast ak-layer-contrast-20 ak-layer-blue-600" />
          <Cell className="ak-layer-contrast ak-layer-contrast-30 ak-layer-blue-600" />
          <Cell className="ak-layer-contrast ak-layer-contrast-40 ak-layer-blue-600 *:ak-text" />
          <Cell className="ak-layer-contrast ak-layer-contrast-50 ak-layer-blue-600" />
          <Cell className="ak-layer-contrast ak-layer-contrast-60 ak-layer-blue-600" />
          <Cell className="ak-layer-contrast ak-layer-contrast-70 ak-layer-blue-600" />
          <Cell className="ak-layer-contrast ak-layer-contrast-80 ak-layer-blue-600" />
          <Cell className="ak-layer-contrast ak-layer-contrast-90 ak-layer-blue-600" />
          <Cell className="ak-layer-contrast ak-layer-contrast-100 ak-layer-blue-600" />
        </Layer>
      </Layer>
      <Layer
        label="ak-layer-mix-<number>"
        className="ak-layer ak-frame ak-frame-cover ak-frame-border flex-col"
      >
        <Layer className="ak-layer ak-frame ak-frame-cover ak-frame-border ak-frame-row">
          <Cell className="ak-layer-mix-0 ak-layer-orange-600" />
          <Cell className="ak-layer-mix-10 ak-layer-orange-600 *:ak-text *:ak-text-h-yellow *:ak-text-neon *:ak-text-max-c-balanced" />
          <Cell className="ak-layer-mix-20 ak-layer-orange-600 *:ak-text *:ak-text-neon" />
          <Cell className="ak-layer-mix-30 ak-layer-orange-600 *:ak-text *:ak-text-desaturate-20" />
          <Cell className="ak-layer-mix-40 ak-layer-orange-600 *:ak-text *:ak-text-cool-50" />
          <Cell className="ak-layer-mix-50 ak-layer-orange-600" />
          <Cell className="ak-layer-mix-60 ak-layer-orange-600" />
          <Cell className="ak-layer-mix-70 ak-layer-orange-600" />
          <Cell className="ak-layer-mix-80 ak-layer-orange-600" />
          <Cell className="ak-layer-mix-90 ak-layer-orange-600" />
          <Cell className="ak-layer-mix-100 ak-layer-orange-600" />
        </Layer>
      </Layer>
      {/* The fade applies after the lightness push and bounds. The push cells
       * mirror an inverted surface, whose push always reaches its bound. With
       * an offset or push, a fade that lands in the forbidden range stays on
       * the far side from the parent; a plain colored fade keeps the nearest
       * side.
       * https://github.com/ariakit/ariakit/issues/8154
       */}
      <Layer
        label="ak-layer-fade-<number>"
        className="ak-layer ak-frame ak-frame-cover ak-frame-border flex-col"
      >
        <Layer className="ak-layer ak-frame ak-frame-cover ak-frame-border ak-frame-row">
          <Cell
            label="push"
            className="ak-layer-push-100 ak-layer-min-l-23 ak-layer-max-l-96 *:ak-text"
          />
          <Cell
            label="push fade"
            className="ak-layer-push-100 ak-layer-min-l-23 ak-layer-max-l-96 ak-layer-fade-80 *:ak-text"
          />
          <Cell
            label="offset fade"
            className="ak-layer-orange-600 ak-layer-10 ak-layer-fade-80 *:ak-text"
          />
          <Cell
            label="color fade"
            className="ak-layer-orange-600 ak-layer-fade-50 *:ak-text"
          />
        </Layer>
      </Layer>
      <Layer
        label="ak-layer-saturate-<number>"
        className="ak-layer ak-frame ak-frame-2xl/1 ak-frame-m-4 ak-frame-border flex-col"
      >
        <Layer className="ak-layer ak-frame ak-frame-cover ak-frame-border ak-frame-row">
          <Cell className="ak-layer-saturate-0" />
          <Cell className="ak-layer-saturate-10" />
          <Cell className="ak-layer-saturate-20" />
          <Cell className="ak-layer-saturate-30" />
          <Cell className="ak-layer-saturate-40" />
        </Layer>
      </Layer>
      <Layer
        label="ak-layer-desaturate-<number>"
        className="ak-layer ak-frame ak-frame-cover ak-frame-border flex-col ak-layer-c-40 ak-edge-red ak-edge-raw ak-frame-start ak-frame-end z-1"
      >
        <Layer className="ak-layer ak-frame ak-frame-cover ak-frame-p-4 ak-frame-ring-2 ak-frame-row">
          <Layer className="ak-layer ak-layer-desaturate-0 ak-frame ak-frame-lg/1 ak-frame-border" />
          <Layer className="ak-layer ak-layer-desaturate-10 ak-frame ak-frame-lg/1 ak-frame-border" />
          <Layer className="ak-layer ak-layer-desaturate-20 ak-frame ak-frame-lg/1 ak-frame-border" />
          <Layer className="ak-layer ak-layer-desaturate-30 ak-frame ak-frame-lg/1 ak-frame-border" />
          <Layer className="ak-layer ak-layer-cool ak-layer-balanced ak-frame ak-frame-lg/1 ak-frame-border ak-edge-warm ak-edge-raw *:ak-text" />
          <Layer className="ak-layer ak-layer-warm ak-layer-balanced ak-frame ak-frame-lg/1 ak-frame-border ak-edge-cool ak-edge-raw *:ak-text" />
        </Layer>
      </Layer>
      <Layer
        label="ak-layer-h-rotate-<number>"
        className="ak-layer ak-frame ak-frame-cover ak-frame-border flex-col border-t-0"
      >
        <Layer className="ak-layer ak-frame ak-frame-cover ak-frame-border ak-frame-row">
          <Cell className="ak-layer-h-rotate-0 ak-layer-balanced ak-edge-darken-100 ak-edge-20 *:ak-text *:ak-text-h-rotate-90" />
          <Cell className="ak-layer-h-rotate-30 ak-layer-balanced ak-edge-desaturate-100 ak-edge-20 ak-edge-l-100 *:ak-text *:ak-text-h-rotate-90" />
          <Cell className="ak-layer-h-rotate-60 ak-layer-balanced *:ak-text *:ak-text-h-rotate-90" />
          <Cell className="ak-layer-h-rotate-90 ak-layer-balanced *:ak-text *:ak-text-h-rotate-90" />
          <Cell className="ak-layer-h-rotate-120 ak-layer-balanced *:ak-text *:ak-text-h-rotate-90" />
          <Cell className="ak-layer-h-rotate-180 ak-layer-balanced *:ak-text *:ak-text-h-rotate-90" />
          <Cell className="ak-layer-h-rotate-240 ak-layer-balanced *:ak-text *:ak-text-h-rotate-90" />
          <Cell className="ak-layer-h-rotate-300 ak-layer-balanced *:ak-text *:ak-text-h-rotate-90" />
          <Cell className="ak-layer-h-rotate-360 ak-layer-balanced *:ak-text *:ak-text-h-rotate-90" />
        </Layer>
      </Layer>
      <Layer
        label="ak-layer-<hue>"
        className="ak-layer ak-frame ak-frame-cover ak-frame-border flex-col border-t-0"
      >
        <Layer className="ak-layer ak-frame ak-frame-cover ak-frame-border ak-frame-row justify-between">
          <Cell className="ak-layer-red ak-layer-balanced ak-frame-cover ak-frame-m-1 *:ak-text" />
          <Cell className="ak-layer-green ak-layer-balanced *:ak-text" />
          <Cell className="ak-layer-blue ak-layer-balanced *:ak-text" />
          <Cell className="ak-layer-magenta ak-layer-balanced *:ak-text" />
          <Cell className="ak-layer-split1 ak-layer-balanced *:ak-text *:ak-text-complementary" />
        </Layer>
      </Layer>
    </>
  );
}

export default function Example() {
  return (
    <div className="flex flex-col gap-4 p-4">
      <Layer
        label="edge inherit root no source"
        className="ak-layer ak-layer-20 ak-edge-inherit ak-frame ak-frame-p-1 ak-frame-border"
      />
      {/* Test-only isolation from inherited layer scheme context. */}
      <div className="[--_ak-ls:transparent] flex flex-wrap items-start gap-4">
        <Layer
          label="parentless dark layer push"
          className="ak-layer ak-layer-gray-950 ak-layer-push-50 ak-frame ak-frame-p-1 ak-frame-border"
        />
        <Layer
          label="parentless dark state push"
          className="ak-layer ak-layer-gray-950 ak-state-push-50 ak-frame ak-frame-p-1 ak-frame-border"
        />
        <Layer
          label="dark push control"
          className="ak-layer ak-layer-gray-950 ak-frame ak-frame-p-1 ak-frame-border flex-col"
        >
          <Layer
            label="nested dark layer push"
            className="ak-layer ak-layer-gray-950 ak-layer-push-50 ak-frame ak-frame-p-1 ak-frame-border"
          />
          <Layer
            label="nested dark state push"
            className="ak-layer ak-layer-gray-950 ak-state-push-50 ak-frame ak-frame-p-1 ak-frame-border"
          />
        </Layer>
        <Layer
          label="light push control"
          className="ak-layer ak-layer-l-100 ak-frame ak-frame-p-1 ak-frame-border flex-col"
        >
          <Layer
            label="light parent dark layer push"
            className="ak-layer ak-layer-gray-950 ak-layer-push-50 ak-frame ak-frame-p-1 ak-frame-border"
          />
          <Layer
            label="light parent dark state push"
            className="ak-layer ak-layer-gray-950 ak-state-push-50 ak-frame ak-frame-p-1 ak-frame-border"
          />
        </Layer>
      </div>
      <Layer
        label="edge inherit no source"
        className="ak-layer ak-layer-blue-600 flex-col"
      >
        <Layer
          label="host"
          className="ak-layer ak-layer-20 ak-edge-inherit ak-frame ak-frame-p-1 ak-frame-border"
        />
      </Layer>
      <Layer
        label="edge inherit edge no source"
        className="ak-layer ak-layer-blue-600 ak-edge-red-600 ak-edge-40 flex-col"
      >
        <Layer
          label="host"
          className="ak-layer ak-layer-20 ak-edge-inherit ak-frame ak-frame-p-1 ak-frame-border"
        />
      </Layer>
      <Layer
        label="One-off"
        className="ak-layer ak-frame ak-frame-[1.25rem]/1 ak-frame-border flex-col"
      >
        <Layer className="flex-wrap items-start">
          <Cell
            label="local contrast"
            className="ak-layer-blue-600 ak-layer-contrast ak-layer-contrast-20"
          />
          <Cell
            label="[--contrast:50]"
            className="[--contrast:50] ak-layer-blue-600 ak-layer-contrast ak-layer-contrast-20"
          />
          <Cell
            label="#898989"
            className="ak-layer-[#131418] *:ak-text *:ak-text-[#898989]"
          />
          <Cell
            label="#808080"
            className="ak-layer-[#131418] *:ak-text *:ak-text-[#808080]"
          />
          <Cell
            label="#248CDF"
            className="ak-layer-[#0C0E12] *:ak-text *:ak-text-[#248CDF]"
          />
          <Cell
            label="#53b4ff"
            className="ak-layer-[#111C2A] *:ak-text *:ak-text-[#53b4ff]"
          />
          <Cell
            label="#007acc"
            className="ak-layer-[#111C2A] *:ak-text *:ak-text-[#007acc]"
          />
          <Cell
            label="L62 orange"
            className="ak-layer-[#0C0E12] *:ak-text *:ak-text-[oklch(0.6243_0.1611_30)]"
          />
          <Cell
            label="L62 green"
            className="ak-layer-[#0C0E12] *:ak-text *:ak-text-[oklch(0.6243_0.1611_150)]"
          />
          <Cell
            label="L62 magenta"
            className="ak-layer-[#0C0E12] *:ak-text *:ak-text-[oklch(0.6243_0.1611_330)]"
          />
          <Cell
            label="L57 orange"
            className="ak-layer-[#111C2A] *:ak-text *:ak-text-[oklch(0.567_0.1616_30)]"
          />
          <Cell
            label="L57 green"
            className="ak-layer-[#111C2A] *:ak-text *:ak-text-[oklch(0.567_0.1616_150)]"
          />
          <Cell
            label="L57 magenta"
            className="ak-layer-[#111C2A] *:ak-text *:ak-text-[oklch(0.567_0.1616_330)]"
          />
          <Cell
            label="#CB8CC6"
            className="ak-layer-[#131418] *:ak-text *:ak-text-[#CB8CC6]"
          />
          <Cell
            label="#CE9178"
            className="ak-layer-[#131418] *:ak-text *:ak-text-[#CE9178]"
          />
          <Cell label="#165DFC" className="*:ak-text *:ak-text-[#165DFC]" />
          <Cell label="raw calc" className="ak-layer-[calc(l+0.1)] *:ak-text" />
          <Cell
            label="raw l/c"
            className="ak-layer-l-[0.62] ak-layer-c-[0.18] *:ak-text"
          />
          <Layer
            label="ak-layer ak-text"
            className="ak-layer ak-layer-80 ak-text ak-text-blue-600 ak-frame ak-frame-p-1 ak-frame-border"
          />
          <Cell
            label="raw ink/edge"
            className="ak-ink-[0.45] ak-edge-alpha-[0.35] *:ak-text"
          />
          <Layer
            label="layer limits"
            className="ak-layer ak-frame ak-frame-p-1 ak-frame-border flex-col"
          >
            <Layer className="flex-wrap items-start">
              <Cell
                label="offset min"
                className="ak-layer-min-70 ak-layer-offset-40"
              />
              <Cell label="offset" className="ak-layer-offset-40" />
              <Cell
                label="push zero offset"
                className="ak-layer-offset-40 ak-layer-push-0"
              />
              <Cell
                label="push zero arbitrary offset"
                className="ak-layer-offset-40 ak-layer-push-[0]"
              />
              <Cell
                label="push min arbitrary"
                className="ak-layer-min-70 ak-layer-push-[0.25]"
              />
              <Cell
                label="push min arbitrary low"
                className="ak-layer-min-[0.2] ak-layer-push-100"
              />
              <Cell
                label="push min target low"
                className="ak-layer-min-20 ak-layer-push-[0.25]"
              />
              <Cell
                label="push min target high"
                className="ak-layer-min-80 ak-layer-push-[0.1]"
              />
              <Cell
                label="push max"
                className="ak-layer-max-30 ak-layer-push-40"
              />
              <Cell
                label="push max arbitrary"
                className="ak-layer-max-[0.8] ak-layer-push-100"
              />
              <Layer
                label="push nested layer"
                className="ak-layer ak-layer-push-60 ak-frame ak-frame-p-1 ak-frame-border flex-col"
              >
                <Cell label="nested blue" className="ak-layer-blue-600" />
              </Layer>
              <Cell
                label="offset max bounds"
                className="ak-layer-min-20 ak-layer-max-30 ak-layer-offset-[0.25]"
              />
              <Cell
                label="state offset"
                className="ak-layer-min-70 ak-state-offset-40"
              />
              <Cell
                label="state push zero"
                className="ak-layer-40 ak-state-push-0"
              />
              <Cell
                label="state push"
                className="ak-layer-max-30 ak-state-push-40"
              />
              <Cell
                label="contrast push"
                className="ak-layer-contrast ak-layer-min-70 ak-layer-push-40"
              />
            </Layer>
          </Layer>
          <Layer
            label="edge inherit"
            className="ak-layer ak-layer-blue-600 ak-edge-red-600 ak-edge-40 ak-frame ak-frame-p-1 ak-frame-border flex-col"
          >
            <Layer className="ak-layer ak-layer-20 ak-edge-inherit ak-frame ak-frame-p-1 ak-frame-border" />
            <Layer
              label="push"
              className="ak-layer ak-layer-20 ak-edge-inherit ak-edge-push-20 ak-frame ak-frame-p-1 ak-frame-border"
            />
            <Layer
              label="skip"
              className="ak-layer ak-layer-20 ak-edge-0 ak-frame ak-frame-p-1 flex-col"
            >
              <Layer
                label="host"
                className="ak-layer ak-layer-20 ak-edge-inherit ak-frame ak-frame-p-1 ak-frame-border"
              />
            </Layer>
            <Layer
              label="inherit skip"
              className="ak-layer ak-layer-20 ak-edge-0 ak-frame ak-frame-p-1 ak-frame-bordering-inherit flex-col"
            >
              <Layer
                label="host"
                className="ak-layer ak-layer-20 ak-edge-inherit ak-frame ak-frame-p-1 ak-frame-border"
              />
            </Layer>
            <Layer
              label="frame source"
              className="ak-frame ak-frame-p-1 ak-frame-border flex-col"
            >
              <Layer
                label="host"
                className="ak-layer ak-layer-20 ak-edge-inherit ak-frame ak-frame-p-1 ak-frame-border"
              />
            </Layer>
            <Layer
              label="zero"
              className="ak-layer ak-layer-20 ak-edge-0 ak-frame ak-frame-p-1 ak-frame-border-0 flex-col"
            >
              <Layer
                label="host"
                className="ak-layer ak-layer-20 ak-edge-inherit ak-frame ak-frame-p-1 ak-frame-border"
              />
            </Layer>
            <div className="ak-edge-inherit">
              <Layer
                label="host"
                className="ak-layer ak-layer-20 ak-frame ak-frame-p-1 ak-frame-border"
              />
            </div>
          </Layer>
          <Layer
            label="bordering inherit"
            className="ak-layer ak-frame ak-frame-p-1 ak-frame-bordering-4 flex-col"
          >
            <Layer className="ak-layer ak-layer-lighten-20 ak-frame ak-frame-p-1 ak-frame-bordering-inherit" />
            <Layer className="ak-layer ak-layer-darken-20 ak-frame ak-frame-p-1 ak-frame-bordering-inherit" />
            <Layer
              label="skip"
              className="ak-layer ak-layer-lighten-20 ak-frame ak-frame-p-1 flex-col"
            >
              <Layer
                label="host"
                className="ak-layer ak-layer-darken-20 ak-frame ak-frame-p-1 ak-frame-bordering-inherit"
              />
            </Layer>
            <Layer
              label="zero"
              className="ak-layer ak-frame ak-frame-p-1 ak-frame-border-0 flex-col"
            >
              <Layer
                label="host"
                className="ak-layer ak-layer-darken-20 ak-frame ak-frame-p-1 ak-frame-bordering-inherit"
              />
            </Layer>
            <div className="ak-frame ak-frame-bordering-inherit">
              <Layer
                label="host"
                className="ak-layer ak-layer-darken-20 ak-frame ak-frame-p-1 ak-frame-bordering-inherit"
              />
            </div>
          </Layer>
          <Layer
            label="bordering inherit backdrop"
            className="ak-layer ak-frame ak-frame-p-1 ak-frame-bordering-4 flex-col"
          >
            <Layer className="ak-layer ak-layer-lighten-20 ak-frame ak-frame-p-1 ak-frame-cover ak-frame-bordering-inherit ak-frame-backdrop ak-edge-inherit" />
            <Layer className="ak-layer ak-layer-darken-20 ak-frame ak-frame-p-1 ak-frame-cover ak-frame-bordering-inherit ak-frame-backdrop ak-edge-inherit" />
            <Layer
              label="border"
              className="ak-layer ak-frame ak-frame-p-1 ak-frame-border flex-col"
            >
              <Layer
                label="host"
                className="ak-layer ak-layer-darken-20 ak-frame ak-frame-p-1 ak-frame-cover ak-frame-bordering-inherit ak-frame-backdrop ak-edge-inherit"
              />
            </Layer>
          </Layer>
          {/*
           * ak-outset reads the layer around its parent layer, like a bar
           * painted outside its control. Each ak-outset child hangs below its
           * parent, so it paints on the outer layer. The first group shows the
           * same utilities painted on their parent. The nested text checks that
           * text inside an ak-outset layer reads that layer again.
           */}
          <Layer
            label="ak-outset"
            className="ak-layer ak-layer-[#1e293b] ak-frame ak-frame-p-1 ak-frame-border flex-wrap items-start"
          >
            <Layer className="ak-layer ak-layer-[#e2e8f0] ak-frame ak-frame-p-1 ak-frame-border flex-wrap items-start">
              <Cell label="contrast" className="ak-layer-contrast" />
              <Cell label="lighten" className="ak-layer-lighten-10" />
              <Cell label="mix" className="ak-layer-blue-600 ak-layer-mix" />
              <Layer label="text" className="ak-text ak-text-red-600" />
              <Cell
                label="outline"
                className="ak-outline ak-outline-blue-600 outline-2"
              />
            </Layer>
            <div className="pb-10">
              <Layer
                label="contrast"
                className="ak-layer ak-layer-[#e2e8f0] ak-frame ak-frame-p-1 ak-frame-border relative"
              >
                <Cell
                  label="outset"
                  className="ak-layer-contrast ak-outset absolute top-full start-0 mt-1"
                />
              </Layer>
            </div>
            <div className="pb-10">
              <Layer
                label="lighten"
                className="ak-layer ak-layer-[#e2e8f0] ak-frame ak-frame-p-1 ak-frame-border relative"
              >
                <Cell
                  label="outset"
                  className="ak-layer-lighten-10 ak-outset absolute top-full start-0 mt-1"
                />
              </Layer>
            </div>
            <div className="pb-10">
              <Layer
                label="mix"
                className="ak-layer ak-layer-[#e2e8f0] ak-frame ak-frame-p-1 ak-frame-border relative"
              >
                <Cell
                  label="outset"
                  className="ak-layer-blue-600 ak-layer-mix ak-outset absolute top-full start-0 mt-1"
                />
              </Layer>
            </div>
            <div className="pb-10">
              <Layer
                label="text"
                className="ak-layer ak-layer-[#e2e8f0] ak-frame ak-frame-p-1 ak-frame-border relative"
              >
                <Layer
                  label="outset"
                  className="ak-text ak-text-red-600 ak-outset absolute top-full start-0 mt-1"
                />
              </Layer>
            </div>
            <div className="pb-10">
              <Layer
                label="outline"
                className="ak-layer ak-layer-[#e2e8f0] ak-frame ak-frame-p-1 ak-frame-border relative"
              >
                <Cell
                  label="outset"
                  className="ak-outline ak-outline-blue-600 outline-2 ak-outset absolute top-full start-0 mt-1"
                />
              </Layer>
            </div>
            <div className="pb-10">
              <Layer
                label="nested text"
                className="ak-layer ak-layer-[#e2e8f0] ak-frame ak-frame-p-1 ak-frame-border relative"
              >
                <Cell
                  label="outset"
                  className="ak-layer-contrast *:ak-text *:ak-text-red-600 ak-outset absolute top-full start-0 mt-1"
                />
              </Layer>
            </div>
          </Layer>
          {/* A fade that lands in the forbidden range keeps the side away from
           * the lightness of the parent layer. The text scheme of a vivid cyan
           * layer turns light earlier, so it can't give that side. With
           * ak-outset, the side comes from the outer layer. A nested fade reads
           * its own parent, not the side of the fade around it.
           * https://github.com/ariakit/ariakit/issues/8154
           */}
          <Layer
            label="ak-layer-fade side"
            className="ak-layer ak-frame ak-frame-p-1 ak-frame-border flex-wrap items-start"
          >
            <Layer
              label="neon cyan"
              className="ak-layer ak-layer-[oklch(0.48_0.32_195)] ak-frame ak-frame-p-1 ak-frame-border"
            >
              <Cell
                label="push fade"
                className="ak-layer-push-100 ak-layer-min-l-23 ak-layer-max-l-96 ak-layer-fade-80 *:ak-text"
              />
            </Layer>
            <Layer
              label="outset"
              className="ak-layer ak-layer-blue-600 ak-frame ak-frame-p-1 ak-frame-border"
            >
              <div className="pb-10">
                <Layer
                  label="light parent"
                  className="ak-layer ak-layer-[#e2e8f0] ak-frame ak-frame-p-1 ak-frame-border relative"
                >
                  <Cell
                    label="push fade"
                    className="ak-layer-push-100 ak-layer-min-l-23 ak-layer-max-l-96 ak-layer-fade-80 ak-outset absolute top-full start-0 mt-1"
                  />
                </Layer>
              </div>
            </Layer>
            <Layer
              label="nested"
              className="ak-layer ak-layer-blue-600 ak-frame ak-frame-p-1 ak-frame-border"
            >
              <Layer
                label="outer fade"
                className="ak-layer ak-layer-push-100 ak-layer-min-l-23 ak-layer-max-l-96 ak-layer-fade-80 ak-frame ak-frame-p-1 ak-frame-border"
              >
                <Layer
                  label="light layer"
                  className="ak-layer ak-layer-[oklch(0.78_0.02_250)] ak-frame ak-frame-p-1 ak-frame-border"
                >
                  <Cell
                    label="push fade"
                    className="ak-layer-push-100 ak-layer-min-l-23 ak-layer-max-l-96 ak-layer-fade-80 *:ak-text"
                  />
                </Layer>
              </Layer>
            </Layer>
          </Layer>
          <Cell
            label="raw mix"
            className="ak-layer-mix ak-layer-mix-color-[oklch(0.6_0.15_30)] ak-layer-mix-amount-[35%] *:ak-text"
          />
          <Cell
            label="raw mix inputs"
            className="ak-layer-mix-color-[oklch(0.6_0.15_30)] ak-layer-mix-amount-[35%] ak-layer-mix-method-[lab] *:ak-text"
          />
          <Cell label="raw contrast amount" className="ak-layer-contrast-50" />
          <Layer
            label="explicit longhands"
            className="ak-layer ak-frame ak-frame-p-1 ak-frame-border flex-col"
          >
            <Layer className="flex-wrap items-start">
              <Cell
                label="layer"
                className="[--demo-color:oklch(0.55_0.12_260)] [--demo-max-l:0.8] [--demo-offset:0.2] ak-layer-color-(--demo-color) ak-layer-offset-(--demo-offset) ak-layer-max-l-(--demo-max-l) *:ak-text"
              />
              <Cell
                label="state"
                className="[--demo-offset:0.25] ak-state-(--demo-offset)"
              />
              <Cell
                label="mix"
                className="ak-layer-mix [--demo-color:oklch(0.6_0.15_30)] [--demo-mix:35%] [--demo-method:oklch] ak-layer-mix-color-(--demo-color) ak-layer-mix-amount-(--demo-mix) ak-layer-mix-method-(--demo-method) *:ak-text"
              />
              <Cell
                label="edge/text/outline"
                className="[--demo-alpha:0.35] [--demo-color:oklch(0.58_0.18_145)] [--demo-push:0.25] ak-edge-color-(--demo-color) ak-edge-alpha-(--demo-alpha) ak-outline ak-outline-color-(--demo-color) ak-outline-push-(--demo-push) outline-2 *:ak-text *:ak-text-color-(--demo-color) *:ak-text-push-(--demo-push)"
              />
            </Layer>
          </Layer>
          <Layer
            label="ak-layer! modifier cascade"
            className="ak-layer ak-frame ak-frame-p-1 ak-frame-border flex-col"
          >
            <Layer className="flex-wrap items-start">
              <Cell
                label="base"
                className="ak-layer! ak-layer-[oklch(0.55_0.08_260)]"
              />
              <Cell
                label="mix"
                className="ak-layer! ak-layer-[oklch(0.55_0.08_260)] ak-layer-mix-15"
              />
              <Cell
                label="state"
                className="ak-layer! ak-layer-[oklch(0.55_0.08_260)] ak-state-10"
              />
              <Cell
                label="state lighten"
                className="ak-layer! ak-layer-[oklch(0.55_0.08_260)] ak-state-lighten-20"
              />
              <Cell
                label="state darken"
                className="ak-layer! ak-layer-[oklch(0.55_0.08_260)] ak-state-darken-20"
              />
              <Cell
                label="state saturate"
                className="ak-layer! ak-layer-[oklch(0.55_0.08_260)] ak-state-saturate-50"
              />
              <Cell
                label="state desaturate"
                className="ak-layer! ak-layer-[oklch(0.55_0.08_260)] ak-state-desaturate-50"
              />
              <Cell
                label="state hue"
                className="ak-layer! ak-layer-[oklch(0.55_0.08_260)] ak-state-h-rotate-90"
              />
              <Cell
                label="layer push"
                className="ak-layer! ak-layer-[oklch(0.55_0.08_260)] ak-layer-push-20"
              />
              <Cell
                label="state push"
                className="ak-layer! ak-layer-[oklch(0.55_0.08_260)] ak-state-push-20"
              />
              <Cell
                label="contrast base"
                className="ak-layer! ak-layer-[oklch(0.9_0.08_260)]"
              />
              <Cell
                label="layer contrast"
                className="ak-layer! ak-layer-[oklch(0.9_0.08_260)] ak-layer-contrast ak-layer-contrast-20"
              />
            </Layer>
          </Layer>
          <Layer
            label="ak-layer-l-[0.0624999497075] ak-text-<number>"
            className="ak-layer ak-layer-l-[0.0624999497075] ak-frame ak-frame-p-1 ak-frame-border flex-col"
          >
            <Layer className="flex-wrap items-start">
              <Cell className="*:ak-text *:ak-text-0" />
              <Cell className="*:ak-text *:ak-text-10" />
              <Cell className="*:ak-text *:ak-text-20" />
              <Cell className="*:ak-text *:ak-text-30" />
              <Cell className="*:ak-text *:ak-text-40" />
              <Cell className="*:ak-text *:ak-text-50" />
              <Cell className="*:ak-text *:ak-text-60" />
              <Cell className="*:ak-text *:ak-text-70" />
              <Cell className="*:ak-text *:ak-text-80" />
              <Cell className="*:ak-text *:ak-text-90" />
              <Cell className="*:ak-text *:ak-text-100" />
            </Layer>
          </Layer>
        </Layer>
      </Layer>
      <Layer
        label="ak-layer-<number>"
        className="ak-layer ak-frame ak-frame-[1.25rem]/1 ak-frame-border flex-col"
      >
        <Layer className="flex-wrap items-start">
          <Layer className="ak-layer ak-layer-0 ak-frame ak-frame-p-1 ak-frame-border flex-col">
            <Layers />
          </Layer>
          <Layer className="ak-layer ak-layer-10 ak-frame ak-frame-p-1 ak-frame-border flex-col">
            <Layers />
          </Layer>
          <Layer className="ak-layer ak-layer-20 ak-frame ak-frame-p-1 ak-frame-border flex-col">
            <Layers />
          </Layer>
          <Layer className="ak-layer ak-layer-30 ak-frame ak-frame-p-1 ak-frame-border flex-col">
            <Layers />
          </Layer>
          <Layer className="ak-layer ak-layer-40 ak-frame ak-frame-p-1 ak-frame-border flex-col">
            <Layers />
          </Layer>
          <Layer className="ak-layer ak-layer-50 ak-frame ak-frame-p-1 ak-frame-border flex-col">
            <Layers />
          </Layer>
          <Layer className="ak-layer ak-layer-60 ak-frame ak-frame-p-1 ak-frame-border flex-col">
            <Layers />
          </Layer>
          <Layer className="ak-layer ak-layer-70 ak-frame ak-frame-p-1 ak-frame-border flex-col">
            <Layers />
          </Layer>
          <Layer className="ak-layer ak-layer-80 ak-frame ak-frame-p-1 ak-frame-border flex-col">
            <Layers />
          </Layer>
          <Layer className="ak-layer ak-layer-90 ak-frame ak-frame-p-1 ak-frame-border flex-col">
            <Layers />
          </Layer>
          <Layer className="ak-layer ak-layer-100 ak-frame ak-frame-p-1 ak-frame-border flex-col">
            <Layers />
          </Layer>
        </Layer>
      </Layer>
      <Layer
        label="ak-layer-<number> disabled"
        className="ak-layer ak-frame ak-frame-[1.25rem]/1 ak-frame-border flex-col"
        aria-disabled
      >
        <Layer className="flex-wrap items-start">
          <Layer className="ak-layer ak-layer-0 ak-frame ak-frame-p-1 ak-frame-border flex-col">
            <Layers />
          </Layer>
          <Layer className="ak-layer ak-layer-10 ak-frame ak-frame-p-1 ak-frame-border flex-col">
            <Layers />
          </Layer>
          <Layer className="ak-layer ak-layer-20 ak-frame ak-frame-p-1 ak-frame-border flex-col">
            <Layers />
          </Layer>
          <Layer className="ak-layer ak-layer-30 ak-frame ak-frame-p-1 ak-frame-border flex-col">
            <Layers />
          </Layer>
          <Layer className="ak-layer ak-layer-40 ak-frame ak-frame-p-1 ak-frame-border flex-col">
            <Layers />
          </Layer>
          <Layer className="ak-layer ak-layer-100 ak-frame ak-frame-p-1 ak-frame-border flex-col">
            <Layers />
          </Layer>
        </Layer>
      </Layer>
      <Layer
        label="very dark parent (l < 0.13)"
        className="ak-layer ak-frame ak-frame-[1.25rem]/1 ak-frame-border flex-col"
      >
        <Layer className="flex-wrap items-start">
          <Layer className="ak-layer ak-layer-black ak-frame ak-frame-p-1 ak-frame-border flex-col">
            <Layers />
          </Layer>
          <Layer className="ak-layer ak-layer-[oklch(0.05_0_0)] ak-frame ak-frame-p-1 ak-frame-border flex-col">
            <Layers />
          </Layer>
          <Layer className="ak-layer ak-layer-[oklch(0.08_0.02_260)] ak-frame ak-frame-p-1 ak-frame-border flex-col">
            <Layers />
          </Layer>
        </Layer>
      </Layer>
      <Layer className="ak-layer ak-layer-blue-600 ak-frame ak-frame-[1.25rem]/1 ak-frame-border flex-col">
        <Layer className="flex-wrap items-start">
          <Layer className="ak-layer ak-layer-0 ak-frame ak-frame-p-1 ak-frame-border flex-col">
            <Layers />
          </Layer>
          <Layer className="ak-layer ak-layer-10 ak-frame ak-frame-p-1 ak-frame-border flex-col">
            <Layers />
          </Layer>
          <Layer className="ak-layer ak-layer-20 ak-frame ak-frame-p-1 ak-frame-border flex-col">
            <Layers />
          </Layer>
          <Layer className="ak-layer ak-layer-30 ak-frame ak-frame-p-1 ak-frame-border flex-col">
            <Layers />
          </Layer>
          <Layer className="ak-layer ak-layer-40 ak-frame ak-frame-p-1 ak-frame-border flex-col">
            <Layers />
          </Layer>
          <Layer className="ak-layer ak-layer-50 ak-frame ak-frame-p-1 ak-frame-border flex-col">
            <Layers />
          </Layer>
        </Layer>
      </Layer>
      <NestedRadii />
    </div>
  );
}
