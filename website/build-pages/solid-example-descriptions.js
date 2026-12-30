// Keep the Solid example descriptions independent of the React guides.
// Discovery comes from the entry files, including examples added later.
/** @type {Record<string, string>} */
export const solidExampleDescriptions = {
  button: "Render a native button with Ariakit focus and activation behavior.",
  checkbox: "Toggle acceptance of the terms by clicking the box or its label.",
  "checkbox-as-button":
    "Render a checkbox as a button and update its label from the store.",
  "checkbox-custom":
    "Style a checkbox while keeping the native form control accessible.",
  "checkbox-group": "Share a selection across several fruit checkboxes.",
  command: "Use Enter or Space to activate a non-native button.",
  heading: "Nest heading levels without specifying each heading tag.",
  portal: "Render content outside its parent at the bottom of the page.",
  "visually-hidden": "Give an icon button an accessible name with hidden text.",
  collection:
    "Read the number of registered items from a collection store as the list renders.",
  combobox: "Type a fruit name or use the arrow keys to pick a suggestion.",
  "combobox-animated":
    "Animate the suggestions as the combobox popover opens and closes.",
  "combobox-cancel":
    "Clear the current search with a cancel button next to the input.",
  "combobox-disclosure":
    "Toggle the list of suggestions with a separate disclosure button.",
  "combobox-filtering":
    "Filter the list as you type using a signal and a memo.",
  "combobox-filtering-integrated":
    "Let the combobox filter its own items and show a message when none match.",
  "combobox-group": "Group matching foods by category as the search changes.",
  "combobox-links":
    "Render suggestions as links that open their destinations in a new tab.",
  "combobox-multiple":
    "Keep several selected values while searching for another item.",
  "combobox-radix":
    "Render a Solid combobox inside a Radix Popover mounted with React.",
  "combobox-radix-select":
    "Filter options in a React Radix Select with a Solid combobox.",
  "combobox-tabs": "Switch between categories of search results with tabs.",
  "combobox-textarea":
    "Anchor suggestions to the caret and replace the matching text in a textarea.",
  dialog:
    "Control a modal with a signal and dismiss it with the OK button or Escape.",
  "dialog-animated":
    "Animate a dialog and its backdrop as they open and close.",
  "dialog-backdrop-scrollable":
    "Scroll a long recipe by scrolling the area around the dialog.",
  "dialog-combobox-command-menu":
    "Search for commands in a dialog and navigate the results with the keyboard.",
  "dialog-combobox-tab-command-menu":
    "Use tabs to narrow the results of a command search inside a dialog.",
  "dialog-details":
    "Enhance a native details element with a dialog after the page loads.",
  "dialog-framer-motion":
    "Animate a modal and its backdrop with Motion's DOM API.",
  "dialog-radix": "Build a Radix-style dialog API with Solid render callbacks.",
  "dialog-react-router":
    "Control a post dialog with React Router's memory history.",
  "dialog-react-toastify":
    "Keep React Toastify notifications interactive while a Solid dialog is open.",
  "dialog-hide-warning":
    "Ask for confirmation before closing a dialog with an unsaved draft.",
  "dialog-menu":
    "Open a menu inside a recipe dialog and dismiss each layer separately.",
  "dialog-nested":
    "Confirm an item removal in a second dialog without closing the shopping cart.",
  disclosure:
    "Use a disclosure provider to connect a question button to its expandable answer.",
  "disclosure-animated":
    "Animate the height of an answer as it expands and collapses.",
  form: "Connect fields, validation messages and a submit handler to a form store.",
  "form-radio":
    "Choose a favorite color with radio buttons connected to the form.",
  "form-select":
    "Submit a name and favorite fruit using a text field and a custom select.",
  hovercard: "Preview a profile in a card anchored to a link.",
  "hovercard-disclosure": "Provide a keyboard control for opening a hovercard.",
  menu: "Open an actions menu and use the arrow keys to move between commands.",
  "menu-combobox": "Filter menu items with a search field inside the menu.",
  "menu-context-menu": "Position a context menu where you right-click.",
  "menu-framer-motion": "Animate an actions menu with Motion.",
  "menu-item-checkbox":
    "Toggle a menu preference and track its value in a signal.",
  "menu-item-radio": "Choose one sort order from a group of radio menu items.",
  "menu-nested": "Navigate from a parent menu to a submenu and back.",
  "menu-nested-combobox":
    "Search within a submenu and handle an empty result list.",
  "menu-slide": "Slide between levels of a menu within a single panel.",
  "menu-tooltip": "Describe a menu button with a tooltip on the same trigger.",
  menubar:
    "Move between application menus and their commands with the keyboard.",
  "menubar-navigation":
    "Organize navigation links into dropdown menus in a menubar.",
  popover: "Show the details of a meeting next to the invitation button.",
  "popover-lazy":
    "Load the popover when it opens and show a spinner while it loads.",
  "popover-responsive":
    "Adapt the popover layout to the available screen width.",
  "popover-selection": "Position a popover next to a text selection.",
  "popover-standalone": "Control a reusable popover with an open signal.",
  radio: "Choose a single fruit from a labelled radio group.",
  select: "Choose a fruit from a labelled list and skip the disabled option.",
  "select-animated": "Animate a list of options rendered in a portal.",
  "select-combobox": "Search the available options before choosing a value.",
  "select-combobox-tab":
    "Switch tabs and search within a set of selectable options.",
  "select-grid":
    "Use the arrow keys to choose a position in a two-dimensional grid.",
  "select-group": "Organize food options into labelled groups.",
  "select-item-custom":
    "Show account details in custom options while selecting by email address.",
  "select-multiple":
    "Check several options and summarize the selection on the trigger.",
  separator: "Render a horizontal rule with an explicit orientation.",
  tab: "Switch grocery lists by selecting a tab.",
  "tab-react-router": "Select a tab using React Router's memory history.",
  "tab-panel-animated":
    "Animate the change between panels when you switch tabs.",
  toolbar: "Move between editing commands with the arrow keys.",
  "toolbar-select": "Choose text alignment from a select inside a toolbar.",
  tooltip:
    "Show a link destination in a tooltip when the link receives focus or hover.",
  "tooltip-framer-motion":
    "Animate a tooltip with Motion while keeping it anchored to a link.",
};
