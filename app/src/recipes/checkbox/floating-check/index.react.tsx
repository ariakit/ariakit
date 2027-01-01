import * as ak from "@ariakit/react";
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import {
  CheckboxCard,
  CheckboxCardCheck,
  CheckboxCardContent,
  CheckboxCardGrid,
  CheckboxGroup,
} from "@ariakit/ui/components/checkbox.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { useId, useState } from "react";
import { getPhoto } from "../../photos.ts";

const photos = [
  { label: "Yellow van by red rocks", photo: "1469854523086-cc02fe5d8800" },
  { label: "River around a canyon", photo: "1474044159687-1ee9f3a51722" },
  { label: "Dunes at noon", photo: "1473580044384-7ba9967e16a0" },
  { label: "Cabin in the woods", photo: "1449158743715-0a90ebb6d2d8" },
  { label: "Jetty on a still lake", photo: "1439066615861-d1af74d74000" },
  { label: "Golden Gate Bridge", photo: "1501594907352-04cda38ebc29" },
];

export default function Example() {
  const headingId = useId();
  const [selected, setSelected] = useState([
    "1474044159687-1ee9f3a51722",
    "1439066615861-d1af74d74000",
  ]);
  const count = selected.length;
  return (
    <Frame
      $lighten
      $border
      $rounded="3xl"
      $p={5}
      render={<section aria-labelledby={headingId} />}
      className="grid w-96 max-w-full gap-5 shadow-lg"
    >
      <div className="flex items-baseline justify-between gap-3">
        <Heading $level={4} id={headingId}>
          Road trip
        </Heading>
        <Text role="status" $ink={70} className="text-sm tabular-nums">
          {count} of {photos.length} selected
        </Text>
      </div>
      <CheckboxGroup aria-label="Photos to share">
        <ak.CheckboxProvider value={selected} setValue={setSelected}>
          {/* The checks hang over the top of each card, so the rows take a
              larger gap. */}
          <CheckboxCardGrid $minItemSize="5.5rem" $gap="lg">
            {photos.map(({ label, photo }) => (
              <CheckboxCard
                key={photo}
                name="photos"
                value={photo}
                $orientation="vertical"
                $p={1}
              >
                <CheckboxCardCheck $floating />
                <CheckboxCardContent>
                  {/* The card has no text, so the alternative text of the photo
                      names the checkbox. */}
                  <Frame
                    $lightnessPush
                    $p="none"
                    render={<img {...getPhoto(photo, 100)} alt={label} />}
                    className="aspect-square w-full object-cover"
                  />
                </CheckboxCardContent>
              </CheckboxCard>
            ))}
          </CheckboxCardGrid>
        </ak.CheckboxProvider>
      </CheckboxGroup>
      <Button $layer="brand" disabled={count === 0} accessibleWhenDisabled>
        {count === 1 ? "Share 1 photo" : `Share ${count} photos`}
      </Button>
    </Frame>
  );
}
