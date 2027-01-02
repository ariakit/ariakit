import type { TablerIcon } from "@tabler/icons-react";
import {
  IconBuildingBank,
  IconBuildingCarousel,
  IconCoffee,
  IconShip,
  IconToolsKitchen2,
  IconTrees,
} from "@tabler/icons-react";
import type { ReactNode } from "react";
import { useId } from "react";

export type MapLayerId = "transit" | "cycling" | "traffic" | "places";

const river =
  "M236 -20C252 66 318 112 386 152C462 196 520 226 592 266C652 300 706 338 790 356";

const bay =
  "M980 232C908 246 872 292 806 312C744 330 704 366 690 416C682 446 688 470 694 500H980Z";

// The river splits the city in two parts, and each part has its own street
// grid.
const northBank = `${river}L980 356V-20Z`;
const southBank = `${river}L790 500H-20V-20Z`;

const avenues = [
  "M-20 384C140 366 262 342 372 296C470 254 530 216 616 204C740 186 850 142 980 92",
  "M566 -20C556 76 548 146 522 226C492 318 438 396 416 500",
  "M96 -20C120 116 166 206 186 292C202 364 196 430 186 500",
  "M824 -20C814 78 776 160 744 226C716 284 676 330 650 372C632 404 620 452 612 500",
];

interface TrafficJam {
  avenue: number;
  /** The start and the length, in percent of the avenue. */
  start: number;
  length: number;
  heavy?: boolean;
}

const trafficJams: TrafficJam[] = [
  { avenue: 0, start: 32, length: 24 },
  { avenue: 0, start: 41, length: 9, heavy: true },
  { avenue: 1, start: 18, length: 18 },
  { avenue: 2, start: 52, length: 20 },
  { avenue: 3, start: 58, length: 26 },
  { avenue: 3, start: 70, length: 10, heavy: true },
];

const transitLines = [
  {
    className: "stroke-rose-500",
    path: "M-20 128H150L330 308H470L558 220H980",
    stations: [
      [84, 128],
      [226, 204],
      [330, 308],
      [656, 220],
      [748, 220],
      [900, 220],
    ],
  },
  {
    className: "stroke-violet-500",
    path: "M300 500V420L405 315H473L527 261V96L411 -20",
    stations: [
      [342, 378],
      [527, 160],
      [469, 38],
    ],
  },
];

const cyclePaths = [
  "M206 -20C224 76 300 134 372 176C448 220 506 250 578 290C632 320 664 350 676 388C684 414 672 452 676 500",
  "M578 290C600 230 640 210 676 196C730 176 748 120 716 84C690 54 636 44 604 64C574 84 584 152 532 208",
  "M-20 236C60 240 120 262 190 300C250 332 300 330 372 176",
];

interface Place {
  icon: TablerIcon;
  x: number;
  y: number;
}

const places: Place[] = [
  { icon: IconTrees, x: 656, y: 92 },
  { icon: IconBuildingBank, x: 404, y: 230 },
  { icon: IconCoffee, x: 582, y: 352 },
  { icon: IconToolsKitchen2, x: 236, y: 266 },
  { icon: IconBuildingCarousel, x: 660, y: 268 },
  { icon: IconShip, x: 826, y: 326 },
  { icon: IconCoffee, x: 118, y: 398 },
];

const labels = [
  { text: "Old Town", x: 404, y: 264 },
  { text: "Northgate", x: 872, y: 186 },
  { text: "Millside", x: 84, y: 192 },
  { text: "Linden Park", x: 656, y: 126 },
];

function getStreets(blockWidth: number, blockHeight: number) {
  const size = 800;
  let path = "";
  for (let x = -size; x <= size; x += blockWidth) {
    path += `M${x} ${-size}V${size}`;
  }
  for (let y = -size; y <= size; y += blockHeight) {
    path += `M${-size} ${y}H${size}`;
  }
  return path;
}

interface MapLayerProps {
  visible: boolean;
  children: ReactNode;
}

function MapLayer({ visible, children }: MapLayerProps) {
  return (
    <g
      data-visible={visible || undefined}
      className="opacity-0 transition-opacity duration-300 data-visible:opacity-100 motion-reduce:transition-none"
    >
      {children}
    </g>
  );
}

export interface CityMapProps {
  label: string;
  layers: readonly MapLayerId[];
}

// The colors mix with the surface of the frame, so the map follows its color
// scheme.
const mapColors = [
  "[--map-street:white]",
  "ak-dark:[--map-street:color-mix(in_oklab,var(--ak-layer),white_14%)]",
  "[--map-park:color-mix(in_oklab,var(--ak-layer),var(--color-green-500)_28%)]",
  "[--map-water:color-mix(in_oklab,var(--ak-layer),var(--color-sky-500)_32%)]",
  "[--map-water-text:color-mix(in_oklab,var(--ak-text),var(--color-sky-600)_70%)]",
].join(" ");

/** A drawn map of a made-up city. An app would render its map library here. */
export function CityMap({ label, layers }: CityMapProps) {
  const id = useId();
  const northId = `${id}-north`;
  const southId = `${id}-south`;
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox="0 0 960 480"
      // Fills the frame at every size and crops the edges of the city.
      preserveAspectRatio="xMidYMid slice"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`size-full ${mapColors}`}
    >
      <defs>
        <clipPath id={northId}>
          <path d={northBank} />
        </clipPath>
        <clipPath id={southId}>
          <path d={southBank} />
        </clipPath>
      </defs>

      <g className="stroke-(--map-street)" strokeWidth={5}>
        <g clipPath={`url(#${northId})`}>
          <path
            d={getStreets(58, 38)}
            transform="translate(520 226) rotate(-22)"
          />
        </g>
        <g clipPath={`url(#${southId})`}>
          <path
            d={getStreets(46, 38)}
            transform="translate(372 296) rotate(-12)"
          />
        </g>
      </g>

      <g className="fill-(--map-park)">
        <path d="M600 74C634 42 700 50 726 88C752 126 736 172 684 188C640 202 596 196 586 160C578 130 576 96 600 74Z" />
        <path d="M30 300C70 276 138 288 148 326C156 358 128 386 84 384C36 382 0 344 30 300Z" />
        <path d="M980 168C916 192 862 268 764 336H980Z" />
      </g>

      {/* The water covers the streets, and the avenues cross it. */}
      <path d={river} className="stroke-(--map-water)" strokeWidth={34} />
      <path d={bay} className="fill-(--map-water)" />
      <ellipse
        cx={688}
        cy={156}
        rx={22}
        ry={11}
        className="fill-(--map-water)"
      />

      <g className="stroke-(--map-street)" strokeWidth={12}>
        {avenues.map((avenue) => (
          <path key={avenue} d={avenue} />
        ))}
      </g>

      <MapLayer visible={layers.includes("traffic")}>
        <g strokeWidth={5}>
          {avenues.map((avenue) => (
            <path key={avenue} d={avenue} className="stroke-emerald-500" />
          ))}
          {trafficJams.map(({ avenue, start, length, heavy }) => (
            <path
              key={`${avenue}-${start}`}
              d={avenues[avenue]}
              pathLength={100}
              strokeDasharray={`${length} 100`}
              strokeDashoffset={-start}
              className={heavy ? "stroke-red-500" : "stroke-amber-400"}
            />
          ))}
        </g>
      </MapLayer>

      <MapLayer visible={layers.includes("cycling")}>
        <g strokeWidth={4} strokeDasharray="1 8" className="stroke-teal-500">
          {cyclePaths.map((path) => (
            <path key={path} d={path} />
          ))}
        </g>
      </MapLayer>

      <MapLayer visible={layers.includes("transit")}>
        {transitLines.map(({ path, stations, className }) => (
          <g key={path} className={className}>
            <path d={path} strokeWidth={6} />
            {stations.map(([x, y]) => (
              <circle
                key={`${x}-${y}`}
                cx={x}
                cy={y}
                r={6}
                strokeWidth={3}
                className="fill-white"
              />
            ))}
          </g>
        ))}
        {/* The station where people change between the two lines. */}
        <rect
          x={419}
          y={301}
          width={16}
          height={21}
          rx={8}
          strokeWidth={3}
          className="fill-white stroke-zinc-800"
        />
      </MapLayer>

      <g
        textAnchor="middle"
        strokeWidth={4}
        className="fill-current stroke-(--ak-layer) text-[13px] font-medium [paint-order:stroke]"
      >
        {labels.map(({ text, x, y }) => (
          <text key={text} x={x} y={y}>
            {text}
          </text>
        ))}
        <text
          x={862}
          y={388}
          className="fill-(--map-water-text) stroke-none italic"
        >
          Alder Bay
        </text>
      </g>

      <MapLayer visible={layers.includes("places")}>
        {places.map(({ icon: Icon, x, y }) => (
          <g
            key={`${x}-${y}`}
            transform={`translate(${x} ${y})`}
            className="text-white"
          >
            <circle
              r={14}
              strokeWidth={2.5}
              className="fill-orange-600 stroke-current"
            />
            <Icon aria-hidden x={-8} y={-8} width={16} height={16} />
          </g>
        ))}
      </MapLayer>
    </svg>
  );
}
