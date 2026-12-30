import * as Ariakit from "@ariakit/solid";

export default function Example() {
  return (
    <div style={{ display: "flex", "flex-direction": "column", gap: "16px" }}>
      <Ariakit.Toolbar
        aria-label="Text formatting"
        style={{
          display: "flex",
          "flex-wrap": "wrap",
          gap: "8px",
          width: "240px",
        }}
      >
        <Ariakit.ToolbarItem>Bold</Ariakit.ToolbarItem>
        <Ariakit.ToolbarSeparator
          aria-label="Column divider"
          style={{ height: "32px", margin: "0px" }}
        />
        <Ariakit.ToolbarItem>Italic</Ariakit.ToolbarItem>
        <Ariakit.ToolbarItem>Underline</Ariakit.ToolbarItem>
        <Ariakit.ToolbarSeparator
          aria-label="Row divider"
          orientation="horizontal"
          style={{ margin: "0px", width: "100%" }}
        />
        <Ariakit.ToolbarItem>Undo</Ariakit.ToolbarItem>
        <Ariakit.ToolbarItem>Redo</Ariakit.ToolbarItem>
      </Ariakit.Toolbar>
      <Ariakit.Separator
        aria-label="Plain divider"
        orientation="vertical"
        style={{ height: "32px", margin: "0px" }}
      />
    </div>
  );
}
