import * as ak from "@ariakit/react";
import { TagControl } from "@ariakit/react-components/tag/tag-control";
import { TagLabel } from "@ariakit/react-components/tag/tag-label";
import { TagList } from "@ariakit/react-components/tag/tag-list";
import { TagProvider } from "@ariakit/react-components/tag/tag-provider";
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import {
  ComboboxSelect,
  ComboboxItem,
  ComboboxList,
  ComboboxSelectLabel,
  ComboboxPopover,
  ComboboxProvider,
} from "@ariakit/ui/components/combobox.ariakit.react";
import {
  Dialog,
  DialogDisclosure,
  DialogDismiss,
  DialogHeading,
  DialogProvider,
} from "@ariakit/ui/components/dialog.ariakit.react";
import { Input } from "@ariakit/ui/components/input.ariakit.react";
import {
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  Tabs,
} from "@ariakit/ui/components/tabs.ariakit.react";
import {
  TooltipAnchor,
  TooltipPopover,
  TooltipProvider,
} from "@ariakit/ui/components/tooltip.ariakit.react";

export default function Example() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <DialogProvider>
        <DialogDisclosure>Open dialog</DialogDisclosure>
        <Dialog aria-label="Custom dialog label">
          <DialogHeading>Dialog heading</DialogHeading>
          <p>Dialog with aria-label should not have aria-labelledby.</p>
          <DialogDismiss>Close</DialogDismiss>
        </Dialog>
      </DialogProvider>

      <Tabs>
        <TabList aria-label="Tabs">
          <Tab>Tab 1</Tab>
          <Tab>Tab 2</Tab>
        </TabList>
        <TabPanels>
          <TabPanel aria-label="Custom panel label">
            Tab panel with aria-label
          </TabPanel>
          <TabPanel>Tab panel 2</TabPanel>
        </TabPanels>
      </Tabs>

      <ComboboxProvider defaultSelectedValue="Apple">
        <ComboboxSelectLabel>Fruit</ComboboxSelectLabel>
        <ComboboxSelect $kind="field" aria-label="Custom select label" />
        <ComboboxPopover>
          <ComboboxList aria-label="Custom list label">
            <ComboboxItem value="Apple" checkmark="before" />
            <ComboboxItem value="Banana" checkmark="before" />
          </ComboboxList>
        </ComboboxPopover>
      </ComboboxProvider>

      <ak.FormProvider>
        <ak.Form>
          <ak.FormLabel name="name">Name</ak.FormLabel>
          <ak.FormInput
            name="name"
            aria-label="Custom input label"
            render={<Input />}
          />
        </ak.Form>
      </ak.FormProvider>

      <ak.Group aria-label="Custom group label">
        <ak.GroupLabel>Group heading</ak.GroupLabel>
        <Button type="button">Item</Button>
      </ak.Group>

      <TooltipProvider type="label">
        <TooltipAnchor aria-label="Custom anchor label" render={<Button />}>
          Tooltip anchor
        </TooltipAnchor>
        {/* The label stays mounted while hidden, so the anchor could take its
            id as aria-labelledby at rest. */}
        <TooltipPopover unmountOnHide={false}>Tooltip label</TooltipPopover>
      </TooltipProvider>

      <TagProvider>
        <TagLabel>Tag label</TagLabel>
        <TagList
          aria-label="Custom tag list label"
          style={{ display: "contents" }}
        />
      </TagProvider>

      <TagProvider>
        <TagLabel>Tag control label</TagLabel>
        <TagControl aria-label="Custom tag control label" />
      </TagProvider>

      <ak.Group aria-labelledby="explicit-labelledby">
        <ak.GroupLabel>Group heading 2</ak.GroupLabel>
        <span id="explicit-labelledby">Explicit label</span>
      </ak.Group>
    </div>
  );
}
