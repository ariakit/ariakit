import * as Ariakit from "@ariakit/solid";

export default function Example() {
  return (
    <>
      <Ariakit.TooltipProvider hideTimeout={20} timeout={20}>
        <Ariakit.TooltipAnchor<"a">
          render={(props) => <a {...props} href="#tooltip" />}
        >
          Tooltip anchor
        </Ariakit.TooltipAnchor>
        <Ariakit.Tooltip>Tooltip content</Ariakit.Tooltip>
      </Ariakit.TooltipProvider>
      <button>After tooltip</button>
      <Ariakit.TooltipProvider hideTimeout={1000} timeout={20}>
        <Ariakit.TooltipAnchor<"button">
          render={(props) => <button {...props} />}
        >
          Delayed hide anchor
        </Ariakit.TooltipAnchor>
        {/* The exit transition keeps the closed tooltip mounted while the
            pointer moves, so a hide can be pending when focus reopens it. */}
        <Ariakit.Tooltip style={{ transition: "opacity 2s" }}>
          Delayed hide content
        </Ariakit.Tooltip>
      </Ariakit.TooltipProvider>
      <Ariakit.TooltipProvider hideTimeout={20} timeout={20}>
        <label for="tooltip-username">Username</label>
        <Ariakit.TooltipAnchor<"input">
          render={(props) => <input {...props} id="tooltip-username" />}
        />
        <Ariakit.Tooltip>Your public name</Ariakit.Tooltip>
      </Ariakit.TooltipProvider>
    </>
  );
}
