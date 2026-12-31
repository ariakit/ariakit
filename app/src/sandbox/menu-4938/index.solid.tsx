import * as Ariakit from "@ariakit/solid";

export default function Example() {
  return (
    <>
      <p>Please scroll down to partially see the menu button.</p>
      <div
        style={{
          margin: "1000px 250px",
        }}
      >
        <Ariakit.MenuProvider>
          <Ariakit.MenuButton
            style={{
              display: "flex",
              height: "40px",
              "align-items": "center",
              gap: "8px",
            }}
          >
            Actions
            <Ariakit.MenuButtonArrow />
          </Ariakit.MenuButton>
          <Ariakit.Menu
            gutter={8}
            preventBodyScroll={false}
            style={{
              display: "flex",
              "min-width": "180px",
              "flex-direction": "column",
              gap: "4px",
              border: "1px solid",
              "background-color": "white",
              padding: "8px",
            }}
          >
            <Ariakit.MenuItem>Edit</Ariakit.MenuItem>
            <Ariakit.MenuItem>Share</Ariakit.MenuItem>
            <Ariakit.MenuItem disabled>Delete</Ariakit.MenuItem>
            <Ariakit.MenuSeparator />
            <Ariakit.MenuItem>CLICK THIS</Ariakit.MenuItem>
          </Ariakit.Menu>
        </Ariakit.MenuProvider>
      </div>
    </>
  );
}
