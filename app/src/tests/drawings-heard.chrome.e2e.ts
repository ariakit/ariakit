/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { expect } from "@playwright/test";
import type { Heard, readHeard } from "#app/components/drawing/heard.ts";
import { test } from "#app/test-utils/fixtures.ts";
import {
  expectBrowserHeard,
  getBrowserHeard,
} from "./drawings-heard.e2e-helper.ts";

declare global {
  interface Window {
    readHeard: typeof readHeard;
  }
}

// The module has no imports, so it also runs as a script on an empty page,
// where its functions are global.
const source = readFileSync(
  new URL("../components/drawing/heard.ts", import.meta.url),
  "utf8",
);
const script = stripTypeScriptTypes(source).replace(/^export /gm, "");

interface Case {
  /** The element with `data-t` is the one to read. */
  html: string;
  heard: string[];
}

const cases: Record<string, Case[]> = {
  button: [
    { html: `<button data-t>Save</button>`, heard: ["Save", "button"] },
    {
      html: `<button data-t aria-pressed="false">Mute</button>`,
      heard: ["Mute", "toggle button", "not pressed"],
    },
    {
      html: `<button data-t aria-haspopup="menu" aria-expanded="false">File</button>`,
      heard: ["File", "button", "opens a menu", "collapsed"],
    },
    {
      html: `<button data-t aria-haspopup="dialog" aria-expanded="true">Share</button>`,
      heard: ["Share", "button", "opens a dialog", "expanded"],
    },
    {
      html: `<button data-t disabled>Save</button>`,
      heard: ["Save", "button", "unavailable"],
    },
    {
      html: `<div aria-disabled="true"><button data-t>Save</button></div>`,
      heard: ["Save", "button", "unavailable"],
    },
    {
      html: `<div data-t role="button" tabindex="0">Save</div>`,
      heard: ["Save", "button"],
    },
    {
      html: `<button data-t aria-haspopup="grid">Emoji</button>`,
      heard: ["Emoji", "button", "opens a grid"],
    },
    {
      html: `<button data-t aria-haspopup="tree">Files</button>`,
      heard: ["Files", "button", "opens a tree"],
    },
    {
      html: `<button data-t aria-haspopup="true">File</button>`,
      heard: ["File", "button", "opens a menu"],
    },
    {
      html: `<button data-t aria-pressed="true" aria-keyshortcuts="Control+B" aria-description="Makes text bold">Bold</button>`,
      heard: [
        "Bold",
        "toggle button",
        "pressed",
        "Control+B",
        "Makes text bold",
      ],
    },
    {
      html: `<input data-t type="submit" value="Save" />`,
      heard: ["Save", "button"],
    },
  ],
  link: [
    { html: `<a data-t href="/">Home</a>`, heard: ["Home", "link"] },
    {
      html: `<a data-t href="/" aria-current="page">Home</a>`,
      heard: ["Home", "link", "current page"],
    },
    {
      html: `<a data-t href="#a" aria-current="location">Usage</a>`,
      heard: ["Usage", "link", "current location"],
    },
    {
      html: `<span data-t aria-current="page">Shears</span>`,
      heard: ["Shears", "text", "current page"],
    },
  ],
  checkbox: [
    {
      html: `<label><input data-t type="checkbox" /> Apples</label>`,
      heard: ["Apples", "checkbox", "not checked"],
    },
    {
      html: `<input data-t id="a" type="checkbox" checked required /><label for="a">Apples</label>`,
      heard: ["Apples", "checkbox", "checked", "required"],
    },
    {
      html: `<div data-t role="checkbox" aria-checked="mixed" tabindex="0">All</div>`,
      heard: ["All", "checkbox", "partly checked"],
    },
    {
      html: `<label>Other <input data-t type="checkbox" /> <input value="Figs" /></label>`,
      heard: ["Other Figs", "checkbox", "not checked"],
    },
    {
      html: `<label><input data-t type="checkbox" required /> Terms</label>`,
      heard: ["Terms", "checkbox", "not checked", "required", "invalid"],
    },
  ],
  switch: [
    {
      html: `<label><input data-t type="checkbox" role="switch" checked /> Wi-Fi</label>`,
      heard: ["Wi-Fi", "switch", "on"],
    },
    {
      html: `<div data-t role="switch" aria-checked="false" tabindex="0">Wi-Fi</div>`,
      heard: ["Wi-Fi", "switch", "off"],
    },
    {
      // Without the state, people hear that it's off.
      html: `<div data-t role="switch" tabindex="0">Wi-Fi</div>`,
      heard: ["Wi-Fi", "switch", "off"],
    },
    {
      // An element without the role has no state either.
      html: `<div data-t aria-checked="true" tabindex="0">Wi-Fi</div>`,
      heard: ["Wi-Fi", "text"],
    },
    {
      html: `<label>Wi-Fi <button data-t role="switch" aria-checked="true"></button></label>`,
      heard: ["Wi-Fi", "switch", "on"],
    },
  ],
  radio: [
    {
      html: `<div data-t role="radiogroup" aria-label="Size"><input type="radio" /></div>`,
      heard: ["Size", "radio group"],
    },
    {
      html: `<div role="radiogroup"><label><input type="radio" /> S</label><label><input data-t type="radio" checked /> M</label></div>`,
      heard: ["M", "radio button", "checked", "2 of 2"],
    },
    {
      html: `<div role="radiogroup"><div data-t role="radio" aria-checked="false">S</div><div role="radio" aria-checked="true">M</div></div>`,
      heard: ["S", "radio button", "not checked", "1 of 2"],
    },
    {
      html: `<label><input data-t type="radio" name="a" required checked /> S</label>`,
      heard: ["S", "radio button", "checked", "required"],
    },
  ],
  menu: [
    {
      html: `<div data-t role="menubar" aria-label="Editor"><div role="menuitem">File</div></div>`,
      heard: ["Editor", "menu bar"],
    },
    {
      html: `<div data-t role="menu" aria-label="File"><div role="menuitem">New</div></div>`,
      heard: ["File", "menu"],
    },
    {
      // A menu in the menu and a hidden item don't count.
      html: `<div role="menu"><div role="menuitem">New</div><div role="menu"><div role="menuitem">Email</div></div><div role="menuitem" hidden>Old</div><div data-t role="menuitem" aria-haspopup="menu" aria-expanded="false">Share</div></div>`,
      heard: ["Share", "menu item", "opens a menu", "collapsed", "2 of 2"],
    },
    {
      html: `<div role="menu"><div data-t role="menuitem" aria-disabled="true">Paste</div></div>`,
      heard: ["Paste", "menu item", "unavailable", "1 of 1"],
    },
    {
      html: `<div role="menu"><div data-t role="menuitemcheckbox" aria-checked="true">Ruler</div></div>`,
      heard: ["Ruler", "menu item checkbox", "checked", "1 of 1"],
    },
    {
      html: `<div role="menu"><div data-t role="menuitemradio" aria-checked="false">Left</div></div>`,
      heard: ["Left", "menu item radio button", "not checked", "1 of 1"],
    },
    {
      // The items of a hidden group don't count.
      html: `<div role="menu"><div hidden><div role="menuitem">Old</div></div><div data-t role="menuitem">New</div></div>`,
      heard: ["New", "menu item", "1 of 1"],
    },
    {
      html: `<button id="a" aria-label="Actions"></button><div data-t role="menu" aria-labelledby="a"></div>`,
      heard: ["Actions", "menu"],
    },
  ],
  combobox: [
    {
      html: `<input data-t role="combobox" aria-haspopup="listbox" aria-expanded="true" aria-label="Fruit" value="Ap" />`,
      heard: ["Fruit", "combo box", "Ap", "expanded"],
    },
    {
      html: `<div id="a">Fruit</div><button data-t role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-labelledby="a"><span>Apple</span><svg aria-hidden="true"></svg></button>`,
      heard: ["Fruit", "combo box", "Apple", "collapsed"],
    },
    {
      // The value isn't the name.
      html: `<button data-t role="combobox" aria-haspopup="listbox" aria-expanded="false">Apple</button>`,
      heard: ["no name", "combo box", "Apple", "collapsed"],
    },
    {
      html: `<label>Fruit <select data-t><option>Apple</option><option selected>Pear</option></select></label>`,
      heard: ["Fruit", "combo box", "Pear", "collapsed"],
    },
    {
      html: `<div data-t role="listbox" aria-label="Fruit"><div role="option">Apple</div></div>`,
      heard: ["Fruit", "list box"],
    },
    {
      html: `<div role="listbox"><div role="option" aria-selected="false">Apple</div><div role="group"><div data-t role="option" aria-selected="true">Pear</div></div></div>`,
      heard: ["Pear", "option", "selected", "2 of 2"],
    },
    {
      html: `<div role="listbox"><div data-t role="option" aria-posinset="40" aria-setsize="200">Pear</div></div>`,
      heard: ["Pear", "option", "40 of 200"],
    },
    {
      html: `<input data-t role="combobox" aria-haspopup="dialog" aria-expanded="false" aria-label="Date" />`,
      heard: ["Date", "combo box", "opens a dialog", "collapsed"],
    },
  ],
  dialog: [
    {
      html: `<div data-t role="dialog" aria-labelledby="a" aria-describedby="b"><h2 id="a">Delete</h2><p id="b">It can’t be undone.</p></div>`,
      heard: ["Delete", "dialog", "It can’t be undone."],
    },
    {
      html: `<div data-t role="dialog"><h2>Delete</h2></div>`,
      heard: ["no name", "dialog"],
    },
    {
      html: `<div data-t role="alertdialog" aria-label="Delete"></div>`,
      heard: ["Delete", "alert dialog"],
    },
  ],
  field: [
    {
      html: `<label>Email <input data-t type="email" required /></label>`,
      heard: ["Email", "text field", "required"],
    },
    {
      html: `<label for="a">Email</label><input data-t id="a" value="maya" aria-required="true" aria-invalid="true" aria-describedby="b c" /><p id="b">Use your work email.</p><p id="c">Add an @.</p>`,
      heard: [
        "Email",
        "text field",
        "maya",
        "required",
        "invalid",
        "Use your work email. Add an @.",
      ],
    },
    {
      // A placeholder isn't a name.
      html: `<input data-t placeholder="Search fruit" />`,
      heard: ["no name", "text field", "Search fruit"],
    },
    {
      html: `<label>Fruit <input data-t placeholder="Search fruit" /></label>`,
      heard: ["Fruit", "text field", "Search fruit"],
    },
    {
      html: `<input data-t type="search" aria-label="Fruit" placeholder="Search fruit" value="Fig" />`,
      heard: ["Fruit", "search field", "Fig"],
    },
    {
      html: `<input data-t type="password" aria-label="Password" value="figs" />`,
      heard: ["Password", "text field", "••••"],
    },
    {
      html: `<textarea data-t aria-label="Bio">Hi</textarea>`,
      heard: ["Bio", "text field", "Hi"],
    },
    {
      html: `<fieldset disabled><input data-t type="number" aria-label="Guests" value="2" /></fieldset>`,
      heard: ["Guests", "number field", "2", "unavailable"],
    },
    {
      html: `<textarea data-t aria-label="Bio">Hi\nthere </textarea>`,
      heard: ["Bio", "text field", "Hi there"],
    },
    {
      html: `<input data-t aria-label="Key" value="figs" readonly />`,
      heard: ["Key", "text field", "figs", "read only"],
    },
    {
      // The browser checks the value without the attribute.
      html: `<input data-t type="email" aria-label="Email" value="maya" />`,
      heard: ["Email", "text field", "maya", "invalid"],
    },
    {
      html: `<input data-t type="email" aria-label="Email" value="maya" aria-invalid="false" />`,
      heard: ["Email", "text field", "maya"],
    },
  ],
  slider: [
    {
      html: `<input data-t type="range" aria-label="Volume" value="30" />`,
      heard: ["Volume", "slider", "30"],
    },
    {
      html: `<input data-t type="range" aria-label="Volume" value="30" aria-valuetext="30%" />`,
      heard: ["Volume", "slider", "30%"],
    },
    {
      html: `<div data-t role="slider" tabindex="0" aria-label="Volume" aria-valuenow="30"></div>`,
      heard: ["Volume", "slider", "30"],
    },
  ],
  container: [
    {
      html: `<fieldset data-t><legend>Fruit</legend><input /></fieldset>`,
      heard: ["Fruit", "group"],
    },
    {
      html: `<div data-t role="group"><button>Save</button></div>`,
      heard: ["no name", "group"],
    },
    {
      html: `<form data-t aria-label="Sign up"></form>`,
      heard: ["Sign up", "form"],
    },
    { html: `<form data-t></form>`, heard: ["no name", "form"] },
    {
      html: `<div data-t role="toolbar" aria-label="Text style"><button>Bold</button></div>`,
      heard: ["Text style", "toolbar"],
    },
    {
      html: `<nav data-t aria-label="Docs"></nav>`,
      heard: ["Docs", "navigation"],
    },
    { html: `<nav data-t></nav>`, heard: ["no name", "navigation"] },
    {
      html: `<section data-t aria-label="News" aria-busy="true"></section>`,
      heard: ["News", "region", "busy"],
    },
    {
      html: `<section data-t aria-label="Photos" aria-roledescription="carousel"></section>`,
      heard: ["Photos", "carousel"],
    },
    {
      html: `<div data-t role="group" aria-label="2 of 5 photos" aria-roledescription="slide"></div>`,
      heard: ["2 of 5 photos", "slide"],
    },
    { html: `<main data-t></main>`, heard: ["main"] },
    { html: `<article data-t></article>`, heard: ["article"] },
    { html: `<aside data-t></aside>`, heard: ["complementary"] },
    { html: `<blockquote data-t>Hi</blockquote>`, heard: ["blockquote"] },
    { html: `<figure data-t></figure>`, heard: ["figure"] },
    {
      // The caption isn't the name.
      html: `<figure data-t><figcaption>A fig</figcaption></figure>`,
      heard: ["figure"],
    },
    {
      // Without a name, it isn't a region.
      html: `<div data-t role="region">News</div>`,
      heard: ["News", "text"],
    },
    {
      html: `<section data-t aria-label="" aria-labelledby="none">News</section>`,
      heard: ["News", "text"],
    },
    {
      html: `<section data-t id="a" aria-labelledby="a">News</section>`,
      heard: ["News", "region"],
    },
  ],
  text: [
    {
      html: `<div data-t role="status"><svg aria-hidden="true"></svg>3 results, <b>1 new</b></div>`,
      heard: ["status", "3 results, 1 new"],
    },
    { html: `<div data-t role="status"></div>`, heard: ["status"] },
    {
      html: `<div data-t role="alert">Enter your email</div>`,
      heard: ["alert", "Enter your email"],
    },
    { html: `<h3 data-t>Usage</h3>`, heard: ["Usage", "heading", "level 3"] },
    {
      html: `<div data-t role="heading" aria-level="2">Usage</div>`,
      heard: ["Usage", "heading", "level 2"],
    },
    { html: `<hr data-t />`, heard: ["separator"] },
    {
      // The marker isn't a part of the line.
      html: `<ul><li data-t>Figs</li></ul>`,
      heard: ["list item", "Figs"],
    },
    { html: `<p data-t>Hello</p>`, heard: ["Hello", "text"] },
    {
      // Chrome leaves out the span, but not its text.
      html: `<div style="display: flex"><span data-t>Free</span><b>plan</b></div>`,
      heard: ["Free", "text"],
    },
    {
      html: `<p>Hi <span data-t>Free</span></p>`,
      heard: ["Free", "text"],
    },
    {
      html: `<div style="display: flex"><span data-t><b aria-hidden="true"><button>HK</button></b>Hana</span></div>`,
      heard: ["Hana", "text"],
    },
    {
      html: `<div data-t role="region" tabindex="0"><p>8:15 Lisbon</p><p>9:40 Porto</p></div>`,
      heard: ["8:15 Lisbon 9:40 Porto", "text"],
    },
    {
      html: `<ul data-t><li>Figs</li><li>Pears</li></ul>`,
      heard: ["list", "2 items"],
    },
    {
      html: `<ol aria-label="Steps"><li data-t aria-current="step">Pay</li></ol>`,
      heard: ["list item", "Pay", "current step"],
    },
    {
      html: `<img data-t alt="A fig" src="data:," />`,
      heard: ["A fig", "image"],
    },
    { html: `<img data-t src="data:," />`, heard: ["no name", "image"] },
    {
      html: `<span data-t role="img" aria-label="Maya Chen">MC</span>`,
      heard: ["Maya Chen", "image"],
    },
    { html: `<div data-t role="note">Hi</div>`, heard: ["note", "Hi"] },
    { html: `<div data-t role="timer">0:30</div>`, heard: ["timer", "0:30"] },
    { html: `<p role="status" data-t>5 of 5</p>`, heard: ["status", "5 of 5"] },
    {
      // The label isn't a part of the text.
      html: `<div data-t role="status" aria-label="Messages">Saved</div>`,
      heard: ["Messages", "status", "Saved"],
    },
    {
      html: `<div data-t role="alert"><p>Fix these:</p><ul><li>Email</li><li>Name</li></ul></div>`,
      heard: ["alert", "Fix these: Email Name"],
    },
    {
      html: `<ul><li data-t><a href="/" aria-label="Home"><svg></svg></a></li></ul>`,
      heard: ["list item", "Home"],
    },
    {
      // A hidden item and the items of a list in this one don't count.
      html: `<ul data-t><li>Figs<ul><li>Green</li><li>Black</li></ul></li><li aria-hidden="true">/</li><li>Pears</li></ul>`,
      heard: ["list", "2 items"],
    },
    {
      html: `<h2 data-t>Line<br />two</h2>`,
      heard: ["Line two", "heading", "level 2"],
    },
    {
      html: `<p data-t><span aria-hidden="true">x</span></p>`,
      heard: ["text"],
    },
    {
      html: `<svg data-t role="img"><title>A fig</title></svg>`,
      heard: ["A fig", "image"],
    },
  ],
  table: [
    {
      html: `<table data-t><caption>People</caption><tr><td>Maya</td></tr></table>`,
      heard: ["People", "table"],
    },
    {
      html: `<table><thead><tr><th data-t aria-sort="ascending"><button>Name</button></th></tr></thead></table>`,
      heard: ["Name", "column header", "sorted ascending"],
    },
    {
      html: `<table><thead><tr><th data-t aria-sort="descending">Name</th></tr></thead></table>`,
      heard: ["Name", "column header", "sorted descending"],
    },
    {
      html: `<table><tr><th data-t scope="row">Maya</th><td>Editor</td></tr></table>`,
      heard: ["Maya", "row header"],
    },
    {
      html: `<table><tr><th data-t scope="rowgroup">Done</th></tr><tr><td>Ship</td></tr></table>`,
      heard: ["Done", "row header"],
    },
    {
      html: `<table><tr><th data-t>Weight</th><td>3</td></tr></table>`,
      heard: ["Weight", "row header"],
    },
    {
      // An empty corner isn't data.
      html: `<table><tr><td></td><th data-t>Mon</th></tr><tr><th>9am</th><td>x</td></tr></table>`,
      heard: ["Mon", "column header"],
    },
    {
      html: `<table><tr><th data-t>Name</th><th>Role</th></tr><tr><td>Maya</td><td>Editor</td></tr></table>`,
      heard: ["Name", "column header"],
    },
    {
      html: `<table aria-label="People"><tr><th>Name</th><td data-t>Editor</td></tr></table>`,
      heard: ["Editor", "cell"],
    },
    {
      html: `<table aria-label="People"><tr data-t><th>Name</th><td>Editor</td></tr></table>`,
      heard: ["row"],
    },
    {
      html: `<div data-t role="grid" aria-label="People"><div role="row"><div role="gridcell">Maya</div></div></div>`,
      heard: ["People", "grid"],
    },
    {
      html: `<div role="grid"><div data-t role="row" aria-selected="true"><div role="gridcell">Maya</div><div role="gridcell">Editor</div></div></div>`,
      heard: ["Maya Editor", "row", "selected"],
    },
    {
      html: `<div role="grid"><div role="row"><div data-t role="gridcell" aria-selected="true">Maya</div></div></div>`,
      heard: ["Maya", "cell", "selected"],
    },
  ],
  name: [
    {
      html: `<button data-t><svg></svg></button>`,
      heard: ["no name", "button"],
    },
    {
      html: `<button data-t title="Close"><svg></svg></button>`,
      heard: ["Close", "button"],
    },
    {
      html: `<button data-t><svg aria-label="Dismiss popup"></svg></button>`,
      heard: ["Dismiss popup", "button"],
    },
    {
      html: `<button data-t aria-label="">Save</button>`,
      heard: ["Save", "button"],
    },
    {
      html: `<button data-t><svg aria-hidden="true"><text>x</text></svg> Save <kbd aria-hidden="true">S</kbd><i hidden>all</i></button>`,
      heard: ["Save", "button"],
    },
    {
      // Visually hidden text is a part of the name.
      html: `<button data-t>Copy<span style="position: absolute; width: 1px; height: 1px; overflow: hidden">API key</span></button>`,
      heard: ["Copy API key", "button"],
    },
    {
      html: `<button data-t style="display: flex"><img alt="Fig" src="data:," /><span>Add</span><b>3</b></button>`,
      heard: ["Fig Add 3", "button"],
    },
    { html: `<button data-t>Re<b>do</b></button>`, heard: ["Redo", "button"] },
    {
      html: `<button data-t id="a" aria-labelledby="a b">Delete</button><span id="b">Photo</span>`,
      heard: ["Delete Photo", "button"],
    },
    {
      // A hidden label still gives the name.
      html: `<div data-t role="group" aria-labelledby="a"><div id="a" aria-hidden="true">Fruit</div></div>`,
      heard: ["Fruit", "group"],
    },
    {
      html: `<button data-t aria-label="Like" aria-description="128 likes">128</button>`,
      heard: ["Like", "button", "128 likes"],
    },
    {
      html: `<button data-t aria-describedby="a">Save</button><div id="a" hidden>Saves the draft</div>`,
      heard: ["Save", "button", "Saves the draft"],
    },
  ],
};

test("the line of a hidden element isn't what the browser gives", async ({
  page,
}) => {
  const html = `<div aria-hidden="true"><p><span data-t>Free</span></p></div>`;
  await page.setContent(`<!doctype html><body>${html}</body>`);
  const heard = await getBrowserHeard(page.locator("[data-t]"));
  expect(heard).toEqual(["no name", "none"]);
});

for (const [name, group] of Object.entries(cases)) {
  test(`the line of a screen reader is what the browser gives: ${name}`, async ({
    page,
  }) => {
    await page.addScriptTag({ content: script });
    for (const { html, heard } of group) {
      await page.setContent(`<!doctype html><body>${html}</body>`);
      const element = page.locator("[data-t]");
      const read: Heard = await element.evaluate((element) =>
        window.readHeard(element),
      );
      const parts = [read.name || (read.name === "" && "no name"), read.role];
      expect([...parts, ...read.states].filter(Boolean), html).toEqual(heard);
      await expectBrowserHeard(element, heard, html);
    }
  });
}
