import * as ak from "@ariakit/solid";
import {
  Button,
  ComboboxSelect,
  ComboboxItem,
  ComboboxList,
  ComboboxSelectLabel,
  ComboboxPopover,
  ComboboxProvider,
  Dialog,
  DialogDisclosure,
  DialogDismiss,
  DialogHeading,
  DialogProvider,
  Tab,
  TabList,
  TabPanel,
  TabProvider,
  TooltipAnchor,
  Tooltip,
  TooltipProvider,
} from "@ariakit/solid";
import { TagControl } from "@ariakit/solid-components/tag/tag-control";
import { TagLabel } from "@ariakit/solid-components/tag/tag-label";
import { TagList } from "@ariakit/solid-components/tag/tag-list";
import { TagProvider } from "@ariakit/solid-components/tag/tag-provider";

export default function Example() {
  return (
    <div style={{ display: "flex", "flex-direction": "column", gap: "16px" }}>
      <DialogProvider>
        <DialogDisclosure>Open dialog</DialogDisclosure>
        <Dialog aria-label="Custom dialog label">
          <DialogHeading>Dialog heading</DialogHeading>
          <p>Dialog with aria-label should not have aria-labelledby.</p>
          <DialogDismiss>Close</DialogDismiss>
        </Dialog>
      </DialogProvider>

      <TabProvider>
        <TabList aria-label="Tabs">
          <Tab>Tab 1</Tab>
          <Tab>Tab 2</Tab>
        </TabList>
        <div>
          <TabPanel aria-label="Custom panel label">
            Tab panel with aria-label
          </TabPanel>
          <TabPanel>Tab panel 2</TabPanel>
        </div>
      </TabProvider>

      <ComboboxProvider defaultSelectedValue="Apple">
        <ComboboxSelectLabel>Fruit</ComboboxSelectLabel>
        <ComboboxSelect aria-label="Custom select label" />
        <ComboboxPopover>
          <ComboboxList aria-label="Custom list label">
            <ComboboxItem value="Apple" />
            <ComboboxItem value="Banana" />
          </ComboboxList>
        </ComboboxPopover>
      </ComboboxProvider>

      <ak.FormProvider>
        <ak.Form>
          <ak.FormLabel name="name">Name</ak.FormLabel>
          <ak.FormInput name="name" aria-label="Custom input label" />
        </ak.Form>
      </ak.FormProvider>

      <ak.Group aria-label="Custom group label">
        <ak.GroupLabel>Group heading</ak.GroupLabel>
        <Button type="button">Item</Button>
      </ak.Group>

      <TooltipProvider type="label">
        <TooltipAnchor<typeof Button<"button">>
          aria-label="Custom anchor label"
          render={(props) => <Button {...props} />}
        >
          Tooltip anchor
        </TooltipAnchor>
        {/* The label stays mounted while hidden, so the anchor could take its
            id as aria-labelledby at rest. */}
        <Tooltip unmountOnHide={false}>Tooltip label</Tooltip>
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
