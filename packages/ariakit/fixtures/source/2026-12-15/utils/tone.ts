// The component `tip` of the version before had another helper with this name.
function getTipTone(name: string) {
  return `${name}-calm`;
}

/** The tone of a part of the page. */
export function getToneName(name: string) {
  return getTipTone(name);
}
