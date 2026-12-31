import * as Ariakit from "@ariakit/solid";

export default function Example() {
  const defaultSelectedId = "default-selected-tab";
  return (
    <div class="wrapper">
      <Ariakit.TabProvider defaultSelectedId={defaultSelectedId}>
        <Ariakit.TabList class="tab-list" aria-label="Groceries">
          <Ariakit.Tab class="tab">Fruits</Ariakit.Tab>
          <Ariakit.Tab class="tab" id={defaultSelectedId}>
            Vegetables
          </Ariakit.Tab>
          <Ariakit.Tab class="tab" disabled>
            Meat
          </Ariakit.Tab>
        </Ariakit.TabList>
        <div class="panels">
          <Ariakit.TabPanel>
            <ul>
              <li>🍎 Apple</li>
              <li>🍇 Grape</li>
              <li>🍊 Orange</li>
            </ul>
          </Ariakit.TabPanel>
          <Ariakit.TabPanel tabId={defaultSelectedId}>
            <ul>
              <li>🥕 Carrot</li>
              <li>🧅 Onion</li>
              <li>🥔 Potato</li>
            </ul>
          </Ariakit.TabPanel>
          <Ariakit.TabPanel>
            <ul>
              <li>🥩 Beef</li>
              <li>🍗 Chicken</li>
              <li>🥓 Pork</li>
            </ul>
          </Ariakit.TabPanel>
        </div>
      </Ariakit.TabProvider>
    </div>
  );
}
