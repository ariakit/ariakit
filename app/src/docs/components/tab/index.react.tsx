import { Tab, TabList, TabPanel, TabProvider } from "@ariakit/react";
import { tab, tabList, tabPanels, tabs } from "@ariakit/ui/styles/tabs";

export default function Example() {
  return (
    <TabProvider defaultSelectedId="vegetables">
      <div {...tabs.jsx({ className: "w-full max-w-80" })}>
        <TabList aria-label="Groceries" {...tabList.jsx()}>
          <Tab id="fruits" {...tab.jsx()}>
            Fruits
          </Tab>
          <Tab id="vegetables" {...tab.jsx()}>
            Vegetables
          </Tab>
          <Tab id="meat" {...tab.jsx()}>
            Meat
          </Tab>
        </TabList>
        <div {...tabPanels.jsx()}>
          <TabPanel tabId="fruits">Apples, grapes, and oranges</TabPanel>
          <TabPanel tabId="vegetables">Carrots, onions, and potatoes</TabPanel>
          <TabPanel tabId="meat">Beef, chicken, and pork</TabPanel>
        </div>
      </div>
    </TabProvider>
  );
}
