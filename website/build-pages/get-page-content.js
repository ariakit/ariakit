import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, extname, join } from "node:path";
import matter from "gray-matter";
import { camelCase, startCase, upperFirst } from "lodash-es";
import { PAGE_SOLID_REGEX } from "./const.js";
import { getPageName } from "./get-page-name.js";
import { pathToPosix } from "./path-to-posix.js";
import { solidExampleDescriptions } from "./solid-example-descriptions.js";

/**
 * Gets the page tree from a file path.
 * @param {string | import("./types.js").Reference} filename
 */
export function getPageContent(filename) {
  if (typeof filename !== "string") {
    return createReferencePageContent(filename);
  }
  const isMarkdown = extname(filename) === ".md";
  const content = isMarkdown
    ? readFileSync(filename, "utf8")
    : createPageContent(filename);
  return content;
}

/**
 * Creates a page content string from a file path.
 * @param {string} filename
 */
function createPageContent(filename) {
  const importPath = pathToPosix(basename(filename));
  const playground = `<a href="./${importPath}" data-playground>Example</a>`;
  if (!PAGE_SOLID_REGEX.test(filename)) {
    return `# ${getPageName(filename)}\n${playground}`;
  }

  // The sibling README documents React. Only share its title and access
  // settings, never its code, body, screenshots or framework-specific tags.
  const readme = join(dirname(filename), "readme.md");
  const { data, content } = matter(
    existsSync(readme) ? readFileSync(readme, "utf8") : "",
  );
  const slug = basename(dirname(filename));
  const title = content.match(/^# (.+)$/m)?.[1] ?? startCase(slug);
  const description =
    solidExampleDescriptions[slug] ??
    "Explore the live preview and its Solid source code.";
  const tags = ["Solid 2"];
  for (const tag of ["Plus", "Abstracted examples"]) {
    if (data.tags?.includes(tag)) tags.push(tag);
  }
  return matter.stringify(
    `# ${title} (Solid 2)

<div data-description>

${description}

</div>

<div data-tags></div>

This example uses the experimental workspace version of \`@ariakit/solid\` with Solid 2. Published releases may have a different API.

${playground}`,
    { tags, unlisted: !!data.unlisted },
  );
}

/**
 * @param {import("./types.js").Reference} reference
 */
export function createReferencePageContent(reference) {
  const {
    filename,
    name,
    description,
    examples,
    props,
    deprecated,
    returnProps,
  } = reference;

  const moduleName = upperFirst(
    camelCase(basename(filename, extname(filename))),
  );

  /**
   * @param {import("./types.js").ReferenceProp} a
   * @param {import("./types.js").ReferenceProp} b
   */
  const sortProp = (a, b) => {
    if (a.deprecated && !b.deprecated) return 1;
    if (!a.deprecated && b.deprecated) return -1;
    return a.name.localeCompare(b.name);
  };

  const requiredProps = props.filter((prop) => !prop.optional).sort(sortProp);
  const optionalProps = props.filter((prop) => prop.optional).sort(sortProp);
  const sortedReturnProps = returnProps?.slice().sort(sortProp);

  /** @param {string | boolean} [deprecated] */
  const renderDeprecated = (deprecated, warn = false) => {
    if (!deprecated) return "";
    const text = `
**Deprecated**${typeof deprecated === "string" ? `: ${deprecated}` : ""}
`;
    if (!warn) return text;
    return `
<aside data-type="warn">
${text}
</aside>
`;
  };

  /** @param {import("./types.js").ReferenceProp} prop */
  const renderProp = (prop) => {
    return `### ${prop.deprecated ? `~\`${prop.name}\`~` : `\`${prop.name}\``}

${`\`\`\`ts definition
${prop.type}${prop.defaultValue ? ` = ${prop.defaultValue}` : ""}
\`\`\``}${renderDeprecated(prop.deprecated)}
${prop.description.replace(
  "Live examples:",
  `#### Live examples

<div data-cards>

`,
)}
${prop.description.includes("Live examples:") ? "\n</div>" : ""}
${
  prop.examples.length > 0
    ? `
#### Code examples

${prop.examples
  .map((example) =>
    `${example.description ? `${example.description}\n\n` : ""}\`\`\`${
      example.language
    }
${example.code}
\`\`\``.trim(),
  )
  .join("\n\n")}\n`
    : ""
}
`.trim();
  };

  const content = `---
tags:
  - ${moduleName}
---

# ${name}

<div data-tags></div>

${renderDeprecated(deprecated, true)}

${description}

${
  examples.length > 0
    ? `
## Code examples

${examples
  .map((example) =>
    `${example.description ? `${example.description}\n\n` : ""}\`\`\`${
      example.language
    }
${example.code}
\`\`\``.trim(),
  )
  .join("\n\n")}`
    : ""
}
${
  requiredProps.length > 0
    ? `## Required Props

---

${requiredProps.map(renderProp).join("\n\n---\n\n")}\n`
    : ""
}
${
  optionalProps.length > 0
    ? `## Optional Props

---

${optionalProps.map(renderProp).join("\n\n---\n\n")}\n`
    : ""
}
${
  sortedReturnProps && sortedReturnProps.length > 0
    ? `## Return Props

---

${sortedReturnProps.map(renderProp).join("\n\n---\n\n")}\n`
    : ""
}
`;

  return content;
}
