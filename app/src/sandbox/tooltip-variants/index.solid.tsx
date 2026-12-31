import * as Ariakit from "@ariakit/solid";

export default function Example() {
  return (
    <>
      <section aria-label="Instant tooltip">
        <Ariakit.TooltipProvider timeout={0}>
          <Ariakit.TooltipAnchor<typeof Ariakit.Button<"button">>
            render={(props) => <Ariakit.Button {...props} />}
          >
            Instant anchor
          </Ariakit.TooltipAnchor>
          <Ariakit.Tooltip>Instant tooltip</Ariakit.Tooltip>
        </Ariakit.TooltipProvider>
      </section>

      <section aria-label="Tooltip label">
        <Ariakit.TooltipProvider timeout={20}>
          <Ariakit.TooltipAnchor<typeof Ariakit.Button<"button">>
            render={(props) => <Ariakit.Button {...props} />}
          >
            Bold
          </Ariakit.TooltipAnchor>
          <Ariakit.Tooltip>Bold label</Ariakit.Tooltip>
        </Ariakit.TooltipProvider>
      </section>

      <section aria-label="Animated tooltip">
        <Ariakit.TooltipProvider animated={100} timeout={20}>
          <Ariakit.TooltipAnchor<"a">
            render={(props) => <a {...props} href="#animated-tooltip" />}
          >
            Animated anchor
          </Ariakit.TooltipAnchor>
          <Ariakit.Tooltip
            unmountOnHide
            class="opacity-0 transition-opacity duration-100 data-enter:opacity-100"
          >
            Animated tooltip
          </Ariakit.Tooltip>
        </Ariakit.TooltipProvider>
      </section>

      <section aria-label="Tooltip hidden on click">
        <Ariakit.TooltipProvider timeout={20}>
          <Ariakit.TooltipAnchor<typeof Ariakit.Button<"button">>
            render={(props) => <Ariakit.Button {...props} />}
            hideOnClick
          >
            Italic
          </Ariakit.TooltipAnchor>
          <Ariakit.Tooltip>Italic label</Ariakit.Tooltip>
        </Ariakit.TooltipProvider>
      </section>
    </>
  );
}
