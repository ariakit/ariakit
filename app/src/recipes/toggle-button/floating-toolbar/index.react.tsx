import * as ak from "@ariakit/react";
import {
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { FloatingFrame } from "@ariakit/ui/components/floating-frame.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import type { TablerIcon } from "@tabler/icons-react";
import { IconBike, IconCar, IconMapPin, IconTrain } from "@tabler/icons-react";
import { useState } from "react";
import { CityMap } from "./city-map.react.tsx";
import type { MapLayerId } from "./city-map.react.tsx";

interface MapLayer {
  id: MapLayerId;
  label: string;
  icon: TablerIcon;
}

const mapLayers: MapLayer[] = [
  { id: "transit", label: "Transit", icon: IconTrain },
  { id: "cycling", label: "Cycling", icon: IconBike },
  { id: "traffic", label: "Traffic", icon: IconCar },
  { id: "places", label: "Places", icon: IconMapPin },
];

export default function Example() {
  const [visibleIds, setVisibleIds] = useState<MapLayerId[]>([
    "transit",
    "places",
  ]);

  const toggleLayer = (id: MapLayerId) => {
    setVisibleIds((ids) =>
      ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id],
    );
  };

  const visibleLabels = mapLayers
    .filter((layer) => visibleIds.includes(layer.id))
    .map((layer) => layer.label);

  return (
    <Frame
      $lightnessOffset
      $border
      $rounded="2xl"
      $p="none"
      className="@container/map relative h-104 w-4xl max-w-full overflow-hidden"
    >
      <CityMap
        label={`Map of Alder Bay. Layers: ${visibleLabels.join(", ") || "none"}`}
        layers={visibleIds}
      />
      <div className="absolute inset-x-4 bottom-4 flex justify-center">
        <ak.Toolbar
          aria-label="Map layers"
          render={
            <FloatingFrame $p={1} $gap $rounded="full" className="flex" />
          }
        >
          {mapLayers.map((layer) => (
            <ak.ToolbarItem
              key={layer.id}
              render={
                <Button
                  aria-pressed={visibleIds.includes(layer.id)}
                  $selectedInvert
                />
              }
              onClick={() => toggleLayer(layer.id)}
            >
              <ButtonSlot>
                <layer.icon aria-hidden />
              </ButtonSlot>
              <ButtonLabel className="@max-lg/map:sr-only">
                {layer.label}
              </ButtonLabel>
            </ak.ToolbarItem>
          ))}
        </ak.Toolbar>
      </div>
    </Frame>
  );
}
