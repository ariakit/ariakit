import { getSpacing } from "./styles.ts";

/** What the page says at first. */
export async function getGreeting(name: string) {
  return `Hello, ${name}. Leave ${getSpacing(2)} of space.`;
}
