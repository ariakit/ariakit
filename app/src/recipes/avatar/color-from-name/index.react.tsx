import { Avatar } from "@ariakit/ui/components/avatar.ariakit.react";

const hues = [
  "red",
  "orange",
  "yellow",
  "green",
  "cyan",
  "blue",
  "magenta",
] as const;

/** Returns a hue that is always the same for the same name. */
function getHue(name: string) {
  let hash = 0;
  for (const letter of name) {
    hash = (hash * 31 + letter.charCodeAt(0)) >>> 0;
  }
  return hues[hash % hues.length];
}

function getInitials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("");
}

const names = [
  "Hana Kobayashi",
  "Tom Becker",
  "Rosa Delgado",
  "Owen Walsh",
  "Lucia Moreno",
  "Dan Okafor",
  "Mei Tanaka",
  "Ivan Ruiz",
  "Nora Kim",
  "Paul Weber",
];

export default function Example() {
  return (
    <ul
      aria-label="Members"
      className="flex w-72 max-w-full flex-wrap gap-3 text-sm"
    >
      {names.map((name) => (
        <li key={name} className="flex">
          <Avatar
            aria-label={name}
            $layer="brand"
            $hue={getHue(name)}
            $size={12}
          >
            {getInitials(name)}
          </Avatar>
        </li>
      ))}
    </ul>
  );
}
