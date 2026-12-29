---
"ariakit": minor
---

Fewer and smaller files in your project

`ariakit add` now writes only the code that your components need, in one folder. For example, a button has three files, with its styles merged into one style recipe:

```sh
npx ariakit@latest add ui/button
# button.tsx, button.css, and ui.css
```

When you add another component, the code that both share moves to a file for both. Your edits stay. If you edited code that has to come apart, `add` asks what to do. To answer up front, use `--edited keep` or `--edited split`.

The start of your stylesheet now has the imports, the theme, and the rules for the whole page, so you can change them there. `ariakit docs` shows a component as `add` writes it into your project.

A project from an earlier beta has to start again: delete `ariakit.json` and the Ariakit files, and add the components again. There is no `utils` folder any more, so `add` has no `--folder utils=` and `--import utils=`.
