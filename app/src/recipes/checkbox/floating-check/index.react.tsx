import {
  CheckboxCard,
  CheckboxCardCheck,
  CheckboxCardContent,
  CheckboxCardGrid,
  CheckboxCardLabel,
  CheckboxGroup,
} from "@ariakit/ui/components/checkbox.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { getPhoto } from "../../photos.ts";

const photos = [
  {
    value: "mountains",
    label: "Mountains",
    photo: "1454496522488-7a8e488e8606",
    checked: true,
  },
  {
    value: "forest",
    label: "Forest",
    photo: "1441974231531-c6227db76b6e",
  },
  {
    value: "beach",
    label: "Beach",
    photo: "1507525428034-b723cf961d3e",
    checked: true,
  },
  {
    value: "city",
    label: "City",
    photo: "1477959858617-67f85cf4f1df",
  },
];

export default function Example() {
  return (
    // The width fits two columns, so the photos make a square.
    <CheckboxGroup label="Photos to share" className="w-[22rem] max-w-full">
      {/* The checks hang over the top of each card, so the rows take a larger
          gap. */}
      <CheckboxCardGrid $minItemSize="9rem" $gap="lg">
        {photos.map((photo) => (
          <CheckboxCard
            key={photo.value}
            name="photos"
            value={photo.value}
            defaultChecked={photo.checked}
            $orientation="vertical"
            $p={2}
          >
            <CheckboxCardCheck $floating />
            <CheckboxCardContent className="gap-2">
              {/* The label names the photo, so it is decorative. */}
              <Frame
                $lightnessPush
                $rounded="md"
                $p="none"
                render={<img {...getPhoto(photo.photo, 160, 90)} alt="" />}
                className="aspect-video w-full object-cover"
              />
              <CheckboxCardLabel>{photo.label}</CheckboxCardLabel>
            </CheckboxCardContent>
          </CheckboxCard>
        ))}
      </CheckboxCardGrid>
    </CheckboxGroup>
  );
}
