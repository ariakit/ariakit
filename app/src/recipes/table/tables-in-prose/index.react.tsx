import { Code } from "@ariakit/ui/components/code.ariakit.react";
import {
  Heading,
  HeadingDescription,
} from "@ariakit/ui/components/heading.ariakit.react";
import { Kbd } from "@ariakit/ui/components/kbd.ariakit.react";
import { Prose } from "@ariakit/ui/components/prose.ariakit.react";
import {
  Shell,
  ShellFeature,
  ShellMain,
  ShellMainBody,
  ShellMainIntro,
  ShellPopout,
} from "@ariakit/ui/components/shell.ariakit.react";
import {
  Table,
  TableCell,
  TableCellContent,
  TableCellText,
  TableRow,
  TableRowGroup,
} from "@ariakit/ui/components/table.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { Check, Minus, X } from "lucide-react";
import type { ReactNode } from "react";

// Each table takes the band that fits its content: a two-column table stays in
// the text column, a props table pops out one step, and a support matrix takes
// the feature band and scrolls sideways when the page is narrow.
export default function Example() {
  return (
    <Shell>
      <ShellMain>
        <ShellMainIntro>
          <Prose>
            <Heading render={<h1 />}>Combobox</Heading>
            <HeadingDescription>
              A combobox is an input with a list of suggestions. The list
              filters as people type, and the arrow keys move through it while
              focus stays in the input.
            </HeadingDescription>
          </Prose>
        </ShellMainIntro>
        <ShellMainBody>
          <Prose>
            <Heading render={<h2 />}>Keyboard interactions</Heading>
            <p>
              Focus stays in the input the whole time. The keys below move the
              active item in the list, and screen readers follow it through{" "}
              <Code>aria-activedescendant</Code>.
            </p>
          </Prose>
          {/* A short table fits the text column, like a paragraph, and its
              text lines up with the text around it. */}
          <Table aria-label="Keyboard interactions" $borderBlock $gutter="none">
            <TableRowGroup group="head">
              <TableRow>
                <TableCell $fit>Key</TableCell>
                <TableCell>Action</TableCell>
              </TableRow>
            </TableRowGroup>
            <TableRowGroup>
              {keys.map((entry) => (
                <TableRow key={entry.keys.join("+")} $hover={false}>
                  <TableCell header="row" $weight="normal">
                    <span className="flex gap-1">
                      {entry.keys.map((key) => (
                        <Kbd key={key} $kind="keycap">
                          {key}
                        </Kbd>
                      ))}
                    </span>
                  </TableCell>
                  <TableCell>{entry.action}</TableCell>
                </TableRow>
              ))}
            </TableRowGroup>
          </Table>
          <Prose>
            <Heading render={<h2 />}>Props</Heading>
            <p>
              Types and descriptions need more room than the text column, so the
              table pops out one step on each side. When the table gets narrow,
              the type and the default move under the prop name, so the
              description keeps a readable width.
            </p>
          </Prose>
          <ShellPopout>
            {/* The query container is the width of the table, not the page. */}
            <div className="@container/props">
              <Table
                aria-label="Combobox props"
                $borderInline={false}
                container={{ $border: true }}
                $size="sm"
              >
                <TableRowGroup group="head">
                  <TableRow>
                    <TableCell $fit>Prop</TableCell>
                    <TableCell $fit className={wideOnly}>
                      Type
                    </TableCell>
                    <TableCell $fit className={wideOnly}>
                      Default
                    </TableCell>
                    <TableCell>Description</TableCell>
                  </TableRow>
                </TableRowGroup>
                <TableRowGroup>
                  {props.map((prop) => (
                    <TableRow key={prop.name} $hover={false}>
                      <TableCell header="row" className="align-top">
                        <Code>{prop.name}</Code>
                        <Text
                          $weight="normal"
                          className={`${narrowOnly} mt-2 justify-items-start gap-1`}
                        >
                          <Code>{prop.type}</Code>
                          {prop.defaultValue && (
                            <Text $ink={70}>
                              Default: <Code>{prop.defaultValue}</Code>
                            </Text>
                          )}
                        </Text>
                      </TableCell>
                      <TableCell $nowrap className={`${wideOnly} align-top`}>
                        <Code>{prop.type}</Code>
                      </TableCell>
                      <TableCell $nowrap className={`${wideOnly} align-top`}>
                        {prop.defaultValue ? (
                          <Code>{prop.defaultValue}</Code>
                        ) : (
                          <Text $ink={60}>–</Text>
                        )}
                      </TableCell>
                      <TableCell $ink={80} className="align-top">
                        {prop.description}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableRowGroup>
              </Table>
            </div>
          </ShellPopout>
          <Prose>
            <Heading render={<h2 />}>Screen reader support</Heading>
            <p>
              We test each pair of a screen reader and a browser by hand before
              every release. The matrix takes the feature band, and the first
              column stays in place when the table scrolls sideways.
            </p>
          </Prose>
          <ShellFeature>
            <Table
              aria-label="Screen reader support"
              container={{ $border: true }}
              $size="sm"
              $nowrap
            >
              <TableRowGroup group="head">
                <TableRow>
                  <TableCell $sticky="start">Screen reader</TableCell>
                  {supportColumns.map((column) => (
                    <TableCell key={column} className="text-center">
                      {column}
                    </TableCell>
                  ))}
                </TableRow>
              </TableRowGroup>
              <TableRowGroup>
                {support.map((row) => (
                  <TableRow
                    key={`${row.reader}, ${row.browser}`}
                    $hover={false}
                  >
                    <TableCell header="row" $sticky="start">
                      <TableCellContent>
                        <TableCellText>{row.reader}</TableCellText>
                        <TableCellText $ink={70} $weight="normal">
                          {row.browser}
                        </TableCellText>
                      </TableCellContent>
                    </TableCell>
                    {row.results.map((result, index) => (
                      <TableCell
                        key={supportColumns[index]}
                        className="text-center"
                      >
                        <SupportIcon result={result} />
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableRowGroup>
            </Table>
          </ShellFeature>
          <Prose>
            <p>
              Partial support means the screen reader announces the change, but
              only after a short delay or without the item count.
            </p>
          </Prose>
        </ShellMainBody>
      </ShellMain>
    </Shell>
  );
}

// The type and default columns need about 36rem next to a readable description.
// Below that, they move into the prop cell.
const wideOnly = "@max-[36rem]/props:hidden";
const narrowOnly = "hidden @max-[36rem]/props:grid";

type SupportResult = "yes" | "partial" | "no";

const supportIcons = {
  yes: { icon: Check, label: "Supported", text: "success" },
  partial: { icon: Minus, label: "Partial support", text: "warning" },
  no: { icon: X, label: "Not supported", text: "danger" },
} as const;

// The icon shows the result at a glance, and the hidden label says it to screen
// readers.
function SupportIcon({ result }: { result: SupportResult }) {
  const { icon: Icon, label, text } = supportIcons[result];
  return (
    <Text $text={text} render={<span />} className="inline-flex align-middle">
      <Icon aria-hidden className="size-4" />
      <span className="sr-only">{label}</span>
    </Text>
  );
}

const keys: { keys: string[]; action: ReactNode }[] = [
  { keys: ["↓"], action: "Opens the list, or moves to the next item." },
  { keys: ["↑"], action: "Opens the list, or moves to the previous item." },
  { keys: ["Enter"], action: "Selects the active item and closes the list." },
  {
    keys: ["Esc"],
    action: "Closes the list. A second press clears the input.",
  },
  { keys: ["Home", "End"], action: "Moves the caret in the input." },
];

const props: {
  name: string;
  type: string;
  defaultValue?: string;
  description: ReactNode;
}[] = [
  {
    name: "value",
    type: "string",
    description: "The text in the input. Use it with setValue to control it.",
  },
  {
    name: "setValue",
    type: "(value: string) => void",
    description: "Called when the text changes, on each key press.",
  },
  {
    name: "autoSelect",
    type: 'boolean | "always"',
    defaultValue: "false",
    description: (
      <>
        Makes the first item active as people type. Use <Code>"always"</Code> to
        also make it active when the list opens.
      </>
    ),
  },
  {
    name: "showOnClick",
    type: "boolean",
    defaultValue: "true",
    description: "Opens the list when the input is clicked.",
  },
  {
    name: "resetValueOnHide",
    type: "boolean",
    defaultValue: "false",
    description:
      "Clears the input when the list closes without a selection, so the input never shows text that doesn't match an item.",
  },
];

const supportColumns = [
  "Name",
  "Role",
  "Expanded",
  "Active item",
  "Item count",
  "Selection",
  "Empty list",
];

const support: { reader: string; browser: string; results: SupportResult[] }[] =
  [
    {
      reader: "VoiceOver",
      browser: "Safari, macOS",
      results: ["yes", "yes", "yes", "yes", "partial", "yes", "yes"],
    },
    {
      reader: "VoiceOver",
      browser: "Safari, iOS",
      results: ["yes", "yes", "partial", "yes", "no", "yes", "partial"],
    },
    {
      reader: "NVDA",
      browser: "Firefox, Windows",
      results: ["yes", "yes", "yes", "yes", "yes", "yes", "yes"],
    },
    {
      reader: "NVDA",
      browser: "Chrome, Windows",
      results: ["yes", "yes", "yes", "yes", "yes", "yes", "partial"],
    },
    {
      reader: "JAWS",
      browser: "Chrome, Windows",
      results: ["yes", "yes", "yes", "partial", "yes", "yes", "no"],
    },
    {
      reader: "TalkBack",
      browser: "Chrome, Android",
      results: ["yes", "partial", "yes", "yes", "no", "yes", "no"],
    },
  ];
