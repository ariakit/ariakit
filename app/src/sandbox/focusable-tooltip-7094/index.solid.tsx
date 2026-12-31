import * as Ariakit from "@ariakit/solid";

export default function Example() {
  return (
    <div class="flex flex-col items-center gap-12">
      <p>Click here, then press Option+Tab to focus the button.</p>
      <Ariakit.TooltipProvider>
        <Ariakit.TooltipAnchor<typeof Ariakit.Button<"button">>
          render={(props) => <Ariakit.Button {...props} />}
        >
          Bookmark
        </Ariakit.TooltipAnchor>
        <Ariakit.Tooltip>Add to bookmarks</Ariakit.Tooltip>
      </Ariakit.TooltipProvider>
    </div>
  );
}
