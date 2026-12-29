/** The value of a step on the spacing scale. */
export function getSpacing(value: number | string) {
  return typeof value === "number" ? `--spacing(${value})` : value;
}
