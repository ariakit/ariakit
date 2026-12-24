import type packageJson from "../package.json";

type ExportPath = keyof typeof packageJson.exports;

// No exported type can use this one, because the build makes no declaration
// file for `package.json`.
type ExportedComponent = ExportPath extends infer Path
  ? Path extends `./components/${infer Name}.ariakit.react`
    ? Name
    : never
  : never;

export interface ComponentText {
  title: string;
  /** One sentence that starts with "Use it" and says when. */
  use: `Use it ${string}.`;
}

/**
 * The texts of each component for people and agents who choose one. A new
 * component without a text fails the type check.
 */
export const componentTexts = {
  avatar: {
    title: "Avatar",
    use: "Use it to show a person, a team, or an account as a small round photo, initials, or an icon.",
  },
  badge: {
    title: "Badge",
    use: "Use it for a short label beside other content, such as a status, a count, or a category.",
  },
  blockquote: {
    title: "Blockquote",
    use: "Use it for a passage from another source, with the name of the person or the source outside the quoted words.",
  },
  "bounding-box": {
    title: "Bounding Box",
    use: "Use it as decoration, to draw a thin outline around a box like the selection of a design tool.",
  },
  breadcrumb: {
    title: "Breadcrumb",
    use: "Use it to show where the current page is in a hierarchy, with a link to each level above it.",
  },
  button: {
    title: "Button",
    use: "Use it for an action on the page, such as saving a form or opening a dialog, and use a link to go to another page.",
  },
  "button-group": {
    title: "Button Group",
    use: "Use it to put related buttons in one surface, such as the actions of a toolbar.",
  },
  callout: {
    title: "Callout",
    use: "Use it for a note, a tip, or a warning that stands out from the content around it.",
  },
  carousel: {
    title: "Carousel",
    use: "Use it for slides or a row of cards that people move sideways by scrolling or with buttons.",
  },
  checkbox: {
    title: "Checkbox",
    use: "Use it when people turn one option on or off, or choose any number of options, as a checkbox, a switch, or a card.",
  },
  code: {
    title: "Code",
    use: "Use it for a short piece of code inside a line of text.",
  },
  "code-block": {
    title: "Code Block",
    use: "Use it for one or more lines of code, alone or with a title, file tabs, line numbers, and a copy button.",
  },
  combobox: {
    title: "Combobox",
    use: "Use it when people choose a value from a list that opens, either by typing in a text field or from a select button.",
  },
  "copy-button": {
    title: "Copy Button",
    use: "Use it to copy text, such as a command or a link, and to show that the copy worked.",
  },
  dialog: {
    title: "Dialog",
    use: "Use it for a short task or a question that people finish or close before they go on with the page.",
  },
  disclosure: {
    title: "Disclosure",
    use: "Use it to show and hide a section of content with a button, alone or in a group like an accordion.",
  },
  "floating-frame": {
    title: "Floating Frame",
    use: "Use it for a surface that floats over the page and stays there, such as a toolbar or map controls.",
  },
  frame: {
    title: "Frame",
    use: "Use it for a box with padding, a border, and corners that follow the box around it, such as a card.",
  },
  glider: {
    title: "Glider",
    use: "Use it in a group of tabs, radio buttons, or links to slide the highlight to the selected item.",
  },
  heading: {
    title: "Heading",
    use: "Use it for the title of a page or a section, with a level from h1 to h6 that follows its place on the page.",
  },
  hovercard: {
    title: "Hovercard",
    use: "Use it to preview what is behind a link when people hover it, with content that they can move the pointer to.",
  },
  input: {
    title: "Input",
    use: "Use it for a field where people type text, alone or with a label, a description, and an error message.",
  },
  kbd: {
    title: "Kbd",
    use: "Use it to show a key or a keyboard shortcut.",
  },
  layer: {
    title: "Layer",
    use: "Use it to give content only a background that is lighter, darker, or of another color than the one around it, and use a frame when the box also needs padding, a border, or round corners.",
  },
  link: {
    title: "Link",
    use: "Use it for a link in a line of text to another page or section.",
  },
  list: {
    title: "List",
    use: "Use it for bullets, numbered steps, or a checklist that shows what is done but that people cannot check, also with items that open and close.",
  },
  nav: {
    title: "Nav",
    use: "Use it for the main links of a site or an app, in a sidebar or in a bar at the top.",
  },
  option: {
    title: "Option",
    use: "Use it for the label and the icon of an option in a list that you build yourself.",
  },
  pattern: {
    title: "Pattern",
    use: "Use it as decoration, to draw dots, lines, or another repeating pattern behind the content of a section.",
  },
  popover: {
    title: "Popover",
    use: "Use it for more content or controls that open beside a button while people can still use the rest of the page.",
  },
  progress: {
    title: "Progress",
    use: "Use it to show how much of a task is done, as a bar or a circle, or that a task runs with no known end.",
  },
  prose: {
    title: "Prose",
    use: "Use it around long text, such as an article or rendered Markdown, to set the space between its parts.",
  },
  radio: {
    title: "Radio",
    use: "Use it when people choose one option from a short list that shows all options, also as cards or as a segmented control.",
  },
  "rolling-number": {
    title: "Rolling Number",
    use: "Use it for a number that changes on the page, such as a total or a countdown, to roll its digits to the new value.",
  },
  separator: {
    title: "Separator",
    use: "Use it to draw a line between two sections of content or two groups of items.",
  },
  shell: {
    title: "Shell",
    use: "Use it for the layout of a page or an app, with a header, sidebars, a main area, and a footer.",
  },
  skeleton: {
    title: "Skeleton",
    use: "Use it to show the shape of content while it loads.",
  },
  slider: {
    title: "Slider",
    use: "Use it when people choose a number from a range by dragging, such as a volume or an opacity.",
  },
  "slot-frame": {
    title: "Slot Frame",
    use: "Use it for a row of an icon and text that does not look like a button, such as a logo, a title, or a name with a description.",
  },
  table: {
    title: "Table",
    use: "Use it for data in rows and columns that people compare, also with sort buttons in the headers and a look for selected rows.",
  },
  tabs: {
    title: "Tabs",
    use: "Use it to put related content in panels at the same place, where people open one panel at a time.",
  },
  text: {
    title: "Text",
    use: "Use it for a piece of text with its own font, size, weight, or color.",
  },
  "text-frame": {
    title: "Text Frame",
    use: "Use it for text in a box that lines up with the labels of the buttons near it.",
  },
  toc: {
    title: "Table of Contents",
    use: "Use it on a long page to link to its headings and to mark the section that people read.",
  },
  tooltip: {
    title: "Tooltip",
    use: "Use it for a short hint that shows when people hover or focus a control, such as the name of an icon button.",
  },
  "truncated-text": {
    title: "Truncated Text",
    use: "Use it with a tooltip, for text that can be too long for its place, so that the tooltip shows only while the text is cut off.",
  },
} satisfies Record<ExportedComponent, ComponentText>;

/**
 * The name of a component file, such as `button` for
 * `button.ariakit.react.tsx`.
 */
export type ComponentName = keyof typeof componentTexts;
