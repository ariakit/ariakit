import * as ak from "@ariakit/react";
import {
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { Checkbox } from "@ariakit/ui/components/checkbox.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import {
  Table,
  TableCell,
  TableCellFrame,
  TableCellSlot,
  TableCellText,
  TableRow,
  TableRowGroup,
} from "@ariakit/ui/components/table.ariakit.react";
import { TextFrame } from "@ariakit/ui/components/text-frame.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import {
  Download,
  FileImage,
  FileSpreadsheet,
  FileText,
  FolderInput,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useRef, useState } from "react";
import { isPassiveRowClick, preventRowClickSelection } from "../row-click.ts";

// A grid lets the arrow keys move between the checkboxes and the cells, and
// rows report aria-selected. The bar above the table swaps its title for the
// actions while rows are selected, at the same height, so the table doesn't
// move. Shift-click selects a range.
export default function Example() {
  const composite = ak.useCompositeStore();
  const [selected, setSelected] = useState<string[]>(["q3-report.pdf"]);
  const lastIndex = useRef<number | null>(null);
  const allSelected = selected.length === files.length;
  const someSelected = selected.length > 0;

  const toggle = (index: number, checked: boolean, range: boolean) => {
    const anchor = lastIndex.current;
    lastIndex.current = index;
    const from = range && anchor != null ? Math.min(anchor, index) : index;
    const to = range && anchor != null ? Math.max(anchor, index) : index;
    const names = files.slice(from, to + 1).map((file) => file.name);
    setSelected((current) => {
      const others = current.filter((name) => !names.includes(name));
      if (!checked) return others;
      return [...others, ...names];
    });
  };

  return (
    <div className="grid w-4xl max-w-full gap-3">
      {/* The buttons sit 1 step from the edges of the bar, and the frame
          rounds them to follow its corners. Both states have a button, so the
          bar keeps its height. */}
      <Frame
        $layer={someSelected ? "brand" : false}
        $mix={someSelected ? 15 : undefined}
        $rounded="xl"
        $p={1}
        className="flex items-center gap-1 text-sm"
      >
        {someSelected ? (
          <Button
            aria-label="Clear selection"
            onClick={() => {
              setSelected([]);
              lastIndex.current = null;
              // The button leaves with the selection, so focus moves to the
              // first item of the grid, the checkbox that selects all files.
              composite.move(composite.first());
            }}
          >
            <ButtonSlot>
              <X />
            </ButtonSlot>
          </Button>
        ) : (
          // The text frame gives the title the side padding of text, like the
          // labels of the buttons.
          <TextFrame render={<Heading $level={4} />} className="flex-1">
            Files
          </TextFrame>
        )}
        {/* The count stays in the page while it's empty, so screen readers
            announce the first selection too, not only the changes after it. */}
        <Text
          $weight="medium"
          aria-live="polite"
          render={<p />}
          className={someSelected ? "flex-1" : "sr-only"}
        >
          {someSelected && `${selected.length} selected`}
        </Text>
        {someSelected ? (
          <ak.Toolbar
            aria-label="Selected files"
            className="flex items-center gap-1"
          >
            <ak.ToolbarItem render={<Button />}>
              <ButtonSlot>
                <Download />
              </ButtonSlot>
              <ButtonLabel>Download</ButtonLabel>
            </ak.ToolbarItem>
            <ak.ToolbarItem render={<Button />}>
              <ButtonSlot>
                <FolderInput />
              </ButtonSlot>
              <ButtonLabel>Move</ButtonLabel>
            </ak.ToolbarItem>
            <ak.ToolbarItem render={<Button $text="danger" />}>
              <ButtonSlot>
                <Trash2 />
              </ButtonSlot>
              <ButtonLabel>Delete</ButtonLabel>
            </ak.ToolbarItem>
          </ak.Toolbar>
        ) : (
          <Button $kind="bevel" $layer="brand">
            <ButtonSlot>
              <Upload />
            </ButtonSlot>
            <ButtonLabel>Upload</ButtonLabel>
          </Button>
        )}
      </Frame>
      <ak.Composite
        store={composite}
        role="grid"
        aria-multiselectable
        aria-label="Files"
        render={
          <Table $borderInline={false} container={{ $border: true }} $nowrap />
        }
      >
        <TableRowGroup group="head">
          <ak.CompositeRow render={<TableRow />}>
            {/* A checkbox is a slot already, so it goes in the cell as it
                  is. */}
            <TableCell $fit>
              <ak.CompositeItem
                render={
                  <Checkbox
                    aria-label="Select all files"
                    checked={
                      allSelected ? true : someSelected ? "mixed" : false
                    }
                    onChange={(event) => {
                      const { checked } = event.currentTarget;
                      lastIndex.current = null;
                      setSelected(
                        checked ? files.map((file) => file.name) : [],
                      );
                    }}
                  />
                }
              />
            </TableCell>
            <ak.CompositeItem render={<TableCell $grow />}>
              Name
            </ak.CompositeItem>
            <ak.CompositeItem render={<TableCell />}>Owner</ak.CompositeItem>
            <ak.CompositeItem render={<TableCell numeric />}>
              Size
            </ak.CompositeItem>
            <ak.CompositeItem render={<TableCell $fit />}>
              Modified
            </ak.CompositeItem>
          </ak.CompositeRow>
        </TableRowGroup>
        <TableRowGroup>
          {files.map((file, index) => {
            const isSelected = selected.includes(file.name);
            const Icon = fileIcons[file.kind];
            return (
              <ak.CompositeRow
                key={file.name}
                render={
                  <TableRow
                    selected={isSelected}
                    className="cursor-pointer"
                    // Shift+click selects a range of rows, not the text between
                    // the clicks.
                    onMouseDown={preventRowClickSelection}
                    // A click on the row toggles it, like its checkbox.
                    onClick={(event) => {
                      if (!isPassiveRowClick(event)) return;
                      toggle(index, !isSelected, event.shiftKey);
                    }}
                  />
                }
              >
                <TableCell>
                  <ak.CompositeItem
                    render={
                      <Checkbox
                        aria-label={`Select ${file.name}`}
                        checked={isSelected}
                        // Click also covers the Space key, and it knows whether
                        // Shift is down.
                        onClick={(event) => {
                          const { checked } = event.currentTarget;
                          toggle(index, checked, event.shiftKey);
                        }}
                      />
                    }
                  />
                </TableCell>
                <ak.CompositeItem render={<TableCell header="row" />}>
                  <TableCellFrame $weight="normal">
                    <TableCellSlot aria-hidden $ink={60}>
                      <Icon />
                    </TableCellSlot>
                    <TableCellText>{file.name}</TableCellText>
                  </TableCellFrame>
                </ak.CompositeItem>
                <ak.CompositeItem render={<TableCell $ink={70} />}>
                  {file.owner}
                </ak.CompositeItem>
                <ak.CompositeItem render={<TableCell numeric />}>
                  {file.size}
                </ak.CompositeItem>
                <ak.CompositeItem render={<TableCell $ink={70} />}>
                  {file.modified}
                </ak.CompositeItem>
              </ak.CompositeRow>
            );
          })}
        </TableRowGroup>
      </ak.Composite>
    </div>
  );
}

const fileIcons = {
  document: FileText,
  sheet: FileSpreadsheet,
  image: FileImage,
};

const files: {
  name: string;
  kind: keyof typeof fileIcons;
  owner: string;
  size: string;
  modified: string;
}[] = [
  {
    name: "q3-report.pdf",
    kind: "document",
    owner: "Maya Rossi",
    size: "2.4 MB",
    modified: "Today",
  },
  {
    name: "budget-2027.xlsx",
    kind: "sheet",
    owner: "Omar Haddad",
    size: "860 KB",
    modified: "Yesterday",
  },
  {
    name: "launch-banner.png",
    kind: "image",
    owner: "Priya Nair",
    size: "4.1 MB",
    modified: "Nov 30",
  },
  {
    name: "contract-draft.docx",
    kind: "document",
    owner: "Jonas Keller",
    size: "312 KB",
    modified: "Nov 28",
  },
  {
    name: "team-photo.jpg",
    kind: "image",
    owner: "Ines Moreau",
    size: "6.8 MB",
    modified: "Nov 21",
  },
  {
    name: "inventory.csv",
    kind: "sheet",
    owner: "Kenji Mori",
    size: "94 KB",
    modified: "Nov 12",
  },
];
