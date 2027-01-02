import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Glider } from "@ariakit/ui/components/glider.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import {
  RadioCard,
  RadioCardSlot,
  RadioGroup,
} from "@ariakit/ui/components/radio.ariakit.react";
import { Tooltip } from "@ariakit/ui/components/tooltip.ariakit.react";
import { IconLayoutGrid, IconList, IconPhoto } from "@tabler/icons-react";
import { useId, useState } from "react";
import { getPhoto } from "../../photos.ts";

const views = [
  { label: "List", Icon: IconList },
  { label: "Grid", Icon: IconLayoutGrid },
  { label: "Single", Icon: IconPhoto },
] as const;

const photos = [
  { name: "Van", date: "June 2", photo: "1469854523086-cc02fe5d8800" },
  { name: "Canyon", date: "June 3", photo: "1474044159687-1ee9f3a51722" },
  { name: "Dunes", date: "June 5", photo: "1473580044384-7ba9967e16a0" },
  { name: "Cabin", date: "June 8", photo: "1449158743715-0a90ebb6d2d8" },
];

// The same list shows each view, so the photos stay the same elements.
const viewClasses = {
  List: {
    list: "content-start gap-4",
    item: "flex items-center gap-3",
    image: "size-12",
    size: [48, 48],
  },
  Grid: {
    list: "grid-cols-2 gap-3",
    item: "grid gap-1",
    image: "h-22 w-full",
    size: [170, 88],
  },
  Single: {
    list: "",
    item: "grid gap-1 not-first:hidden",
    image: "h-52 w-full",
    size: [344, 208],
  },
} as const;

export default function Example() {
  const headingId = useId();
  const [view, setView] = useState<keyof typeof viewClasses>("Grid");
  const classes = viewClasses[view];
  const [width, height] = classes.size;
  return (
    <Frame
      $lighten
      $border
      $rounded="3xl"
      $p={5}
      render={<section aria-labelledby={headingId} />}
      className="grid w-96 max-w-full gap-4 shadow-lg"
    >
      <div className="flex items-center justify-between gap-3">
        <Heading $level={4} id={headingId}>
          Road trip
        </Heading>
        <RadioGroup
          aria-label="View"
          value={view}
          setValue={(value) => {
            const next = views.find((item) => item.label === value)?.label;
            if (next) setView(next);
          }}
          $kind="segmented"
          $size="sm"
          $rounded="full"
          $forceRounded
        >
          {views.map(({ label, Icon }) => (
            // The tooltip shows the name on hover and focus. The aria-label
            // names the radio for screen readers.
            <Tooltip key={label} text={label}>
              <RadioCard value={label} aria-label={label} $kind="segmented">
                <RadioCardSlot>
                  <Icon aria-hidden />
                </RadioCardSlot>
              </RadioCard>
            </Tooltip>
          ))}
          <Glider />
        </RadioGroup>
      </div>
      <ul className={`grid h-60 ${classes.list}`}>
        {photos.map((item) => (
          <li key={item.name} className={classes.item}>
            <Frame
              $lightnessPush
              $rounded="lg"
              $p="none"
              render={<img {...getPhoto(item.photo, width, height)} alt="" />}
              className={`object-cover ${classes.image}`}
            />
            <p className="flex min-w-0 flex-1 justify-between gap-2 text-sm">
              <span className="truncate font-medium">{item.name}</span>
              <span className="ak-ink-70 whitespace-nowrap">{item.date}</span>
            </p>
          </li>
        ))}
      </ul>
    </Frame>
  );
}
