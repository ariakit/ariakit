import * as Ariakit from "@ariakit/solid";

const itemStyle = {
  border: "1px solid #ddd",
  height: "56px",
  padding: "12px 16px",
} as const;

function MenuContent({ label }: { label: string }) {
  return (
    <Ariakit.Menu gutter={4} portal>
      <Ariakit.MenuItem style={itemStyle}>{label} one</Ariakit.MenuItem>
      <Ariakit.MenuItem style={itemStyle}>{label} two</Ariakit.MenuItem>
    </Ariakit.Menu>
  );
}

function MenubarExample() {
  return (
    <section>
      <h2>Menubar</h2>
      <Ariakit.MenubarProvider>
        <Ariakit.Menubar style={{ display: "flex", gap: "8px" }}>
          {["File", "Edit", "View"].map((label) => (
            <Ariakit.MenuProvider>
              <Ariakit.MenuItem
                render={(props) => <Ariakit.MenuButton<"div"> {...props} />}
                style={itemStyle}
              >
                {label}
              </Ariakit.MenuItem>
              <MenuContent label={label} />
            </Ariakit.MenuProvider>
          ))}
        </Ariakit.Menubar>
      </Ariakit.MenubarProvider>
    </section>
  );
}

function ScrollableMenuExample() {
  return (
    <section style={{ "margin-top": "1200px" }}>
      <h2>Scrollable menu</h2>
      <Ariakit.MenuProvider>
        <Ariakit.MenuButton>Actions</Ariakit.MenuButton>
        <Ariakit.Menu
          gutter={4}
          style={{ "max-height": "180px", overflow: "auto" }}
        >
          {["Cut", "Copy", "Paste", "Delete", "Duplicate"].map((label) => (
            <Ariakit.MenuItem style={itemStyle}>{label}</Ariakit.MenuItem>
          ))}
          <Ariakit.MenuProvider>
            <Ariakit.MenuItem
              render={(props) => <Ariakit.MenuButton<"div"> {...props} />}
              style={itemStyle}
            >
              Share
            </Ariakit.MenuItem>
            <MenuContent label="Share" />
          </Ariakit.MenuProvider>
        </Ariakit.Menu>
      </Ariakit.MenuProvider>
    </section>
  );
}

export default function Example() {
  return (
    <main>
      <MenubarExample />
      <ScrollableMenuExample />
    </main>
  );
}
