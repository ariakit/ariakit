/**
 * Agents also send a link to a page of the site, or the title with a capital
 * letter. The server answers for all other names.
 */
export function getPageName(text: string) {
  const path = text
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\/[^/]+/, "")
    .replace(/[?#].*$/, "")
    .replace(/^\/+|\/+$/g, "");
  return path
    .replace(/^(?:react|solid)\/(?=(?:recipes|components|previews)\/)/, "")
    .replace(/^(?:recipes|previews)\//, "");
}

/**
 * The site copies the link to one example of a page with the last part of its
 * name after the `#`. The first example of a page has the name of the page.
 */
export function getName(text: string) {
  const name = getPageName(text);
  const id = text.split("#")[1]?.trim().toLowerCase();
  if (!id) return name;
  if (name.split("/").at(-1) === id) return name;
  return `${name}/${id}`;
}
