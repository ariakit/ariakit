import * as ak from "@ariakit/react";
import {
  Badge,
  BadgeLabel,
  BadgeSlot,
} from "@ariakit/ui/components/badge.ariakit.react";
import { ButtonGroup } from "@ariakit/ui/components/button-group.ariakit.react";
import {
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Input } from "@ariakit/ui/components/input.ariakit.react";
import {
  Nav,
  NavLink,
  NavLinkLabel,
  NavSlot,
} from "@ariakit/ui/components/nav.ariakit.react";
import {
  Shell,
  ShellFooter,
  ShellCenter,
  ShellEnd,
  ShellStart,
  ShellHeader,
  ShellMain,
  ShellMainBody,
  ShellContent,
  ShellFull,
  ShellSidebar,
  ShellSidebarBody,
  ShellSidebarHeader,
} from "@ariakit/ui/components/shell.ariakit.react";
import { TextFrame } from "@ariakit/ui/components/text-frame.ariakit.react";
import {
  IconBallpen,
  IconCheck,
  IconFrame,
  IconHandStop,
  IconLayoutSidebar,
  IconLayoutSidebarRight,
  IconPhoto,
  IconPlayerPlay,
  IconPointer,
  IconShare,
  IconSquare,
  IconTypography,
} from "@tabler/icons-react";
import type { TablerIcon } from "@tabler/icons-react";
import { useId, useState } from "react";
import { getPhoto } from "../../photos.ts";

type Mode = "design" | "prototype" | "inspect";
type ToolId = "move" | "frame" | "rectangle" | "text" | "pen" | "hand";

interface Layer {
  id: string;
  name: string;
  icon: TablerIcon;
  x: number;
  y: number;
  width: number;
  height: number;
  fill: string;
}

interface Tool {
  id: ToolId;
  label: string;
  icon: TablerIcon;
}

const selectedClass =
  "outline outline-2 outline-offset-4 ak-outline ak-outline-brand";

export default function Example() {
  const [layersOpen, setLayersOpen] = useState(true);
  const [propertiesOpen, setPropertiesOpen] = useState(true);
  const [mode, setMode] = useState<Mode>("design");
  const [tool, setTool] = useState<ToolId>("move");
  const [selectedLayerId, setSelectedLayerId] = useState("headline");
  const [cursor, setCursor] = useState({ x: 0, y: 0 });
  const layersId = useId();
  const propertiesId = useId();
  const fillLabelId = useId();
  const selectedLayer = layers.find((layer) => layer.id === selectedLayerId);
  const outlineClass = (layerId: string) =>
    selectedLayerId === layerId ? selectedClass : "";

  return (
    <Shell>
      <ShellHeader $p={2} $stackCenter>
        <ShellStart $shrink>
          <div className="flex min-w-0 items-center gap-2">
            <Button
              aria-label="Toggle layers"
              aria-expanded={layersOpen}
              aria-controls={layersId}
              className="@max-3xl/shell:hidden"
              onClick={() => setLayersOpen(!layersOpen)}
            >
              <ButtonSlot>
                <IconLayoutSidebar aria-hidden />
              </ButtonSlot>
            </Button>
            <ak.Heading className="truncate font-medium">
              Spring Sale Landing Page
            </ak.Heading>
          </div>
        </ShellStart>
        <ShellCenter>
          <ak.RadioProvider
            value={mode}
            setValue={(value) => {
              const match = modes.find((item) => item.id === value);
              if (match) {
                setMode(match.id);
              }
            }}
          >
            <ak.RadioGroup aria-label="Mode" render={<ButtonGroup />}>
              {modes.map((item) => (
                <ak.Radio
                  key={item.id}
                  value={item.id}
                  // Renders the radio role before hydration.
                  type="button"
                  render={<Button $selectedOffset={2} />}
                >
                  <ButtonLabel>{item.label}</ButtonLabel>
                </ak.Radio>
              ))}
            </ak.RadioGroup>
          </ak.RadioProvider>
        </ShellCenter>
        <ShellEnd>
          <Button>
            <ButtonSlot>
              <IconShare aria-hidden />
            </ButtonSlot>
            <ButtonLabel>Share</ButtonLabel>
          </Button>
          <Button aria-label="Play prototype">
            <ButtonSlot>
              <IconPlayerPlay aria-hidden />
            </ButtonSlot>
          </Button>
          <Button
            aria-label="Toggle properties"
            aria-expanded={propertiesOpen}
            aria-controls={propertiesId}
            className="@max-3xl/shell:hidden"
            onClick={() => setPropertiesOpen(!propertiesOpen)}
          >
            <ButtonSlot>
              <IconLayoutSidebarRight aria-hidden />
            </ButtonSlot>
          </Button>
        </ShellEnd>
      </ShellHeader>

      <ShellSidebar
        id={layersId}
        open={layersOpen}
        $width="sm"
        aria-label="Layers"
        landmark="nav"
      >
        <ShellSidebarHeader>
          <TextFrame $p={2} className="font-medium">
            Layers
          </TextFrame>
        </ShellSidebarHeader>
        <ShellSidebarBody $p={2}>
          <Nav $cover bar={{ $offset: "halfway" }}>
            {layers.map((layer) => (
              <NavLink
                key={layer.id}
                href={`#${layer.id}`}
                aria-current={layer.id === selectedLayerId ? "true" : undefined}
                onClick={(event) => {
                  event.preventDefault();
                  setSelectedLayerId(layer.id);
                }}
              >
                <NavSlot aria-hidden>
                  <layer.icon />
                </NavSlot>
                <NavLinkLabel>{layer.name}</NavLinkLabel>
              </NavLink>
            ))}
          </Nav>
        </ShellSidebarBody>
      </ShellSidebar>

      <ShellMain $p={6} $maxWidth="56rem">
        <ShellMainBody>
          <ShellFull
            $layer="canvas"
            className="min-h-[60rem] bg-[radial-gradient(rgb(0_0_0/0.14)_1px,transparent_1px)] bg-size-[1.25rem_1.25rem] dark:bg-[radial-gradient(rgb(255_255_255/0.12)_1px,transparent_1px)]"
            onPointerMove={(event) => {
              const bounds = event.currentTarget.getBoundingClientRect();
              setCursor({
                x: Math.round(event.clientX - bounds.left),
                y: Math.round(event.clientY - bounds.top),
              });
            }}
          >
            <ShellContent className="py-12">
              <Frame
                $layer
                $rounded="xl"
                $border
                $p={6}
                className="grid grid-cols-[minmax(0,1fr)] gap-10 shadow-sm"
              >
                <div
                  className={`flex items-center justify-between rounded-md ${outlineClass("navbar")}`}
                >
                  <span className="font-semibold">Lumen</span>
                  <div className="flex gap-5 text-sm ak-ink-70">
                    <span>Shop</span>
                    <span>Journal</span>
                    <span>About</span>
                  </div>
                </div>
                <div className="grid gap-4">
                  <h2
                    className={`rounded text-4xl leading-tight font-semibold tracking-tight ${outlineClass("headline")}`}
                  >
                    Spring sale: up to 40% off
                  </h2>
                  <p
                    className={`max-w-md text-lg ak-ink-70 ${outlineClass("subcopy")}`}
                  >
                    Lamps, rugs, and planters picked for rooms that get the
                    morning light. Ends Sunday.
                  </p>
                  <div>
                    <Button $layer="brand" className={outlineClass("button")}>
                      Shop the sale
                    </Button>
                  </div>
                </div>
                <img
                  {...getPhoto("1513694203232-719a280e022f", 640, 280)}
                  alt="A living room with a dark sofa, a floor lamp, and a tall plant"
                  className={`aspect-16/7 w-full rounded-lg object-cover ${outlineClass("image")}`}
                />
                <div className="@container/features">
                  <div
                    className={`grid gap-4 rounded-lg @xl/features:grid-cols-3 ${outlineClass("features")}`}
                  >
                    {featureCards.map((card) => (
                      <Frame
                        key={card.title}
                        $layer="canvas"
                        $rounded="lg"
                        $border
                        $p={4}
                        className="grid gap-1"
                      >
                        <span className="font-medium">{card.title}</span>
                        <span className="text-sm ak-ink-70">{card.text}</span>
                      </Frame>
                    ))}
                  </div>
                </div>
              </Frame>
            </ShellContent>
          </ShellFull>
        </ShellMainBody>
      </ShellMain>

      <ShellSidebar
        id={propertiesId}
        open={propertiesOpen}
        $side="end"
        $width="md"
        aria-label="Properties"
        landmark="aside"
      >
        <ShellSidebarHeader>
          <span className="font-medium">Properties</span>
        </ShellSidebarHeader>
        <ShellSidebarBody $p={2}>
          {selectedLayer ? (
            <div key={selectedLayer.id} className="grid grid-cols-1 gap-4">
              <label className="grid grid-cols-1 gap-1.5 text-sm">
                <span className="ak-ink-70">Name</span>
                <Input defaultValue={selectedLayer.name} />
              </label>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: "X", value: selectedLayer.x },
                  { label: "Y", value: selectedLayer.y },
                  { label: "W", value: selectedLayer.width },
                  { label: "H", value: selectedLayer.height },
                ].map((field) => (
                  <label
                    key={field.label}
                    className="grid grid-cols-1 gap-1.5 text-sm"
                  >
                    <span className="ak-ink-70">{field.label}</span>
                    <Input type="number" defaultValue={field.value} />
                  </label>
                ))}
              </div>
              <div className="grid grid-cols-1 gap-1.5 text-sm">
                <span id={fillLabelId} className="ak-ink-70">
                  Fill
                </span>
                <div className="flex items-center gap-2">
                  <Frame
                    aria-hidden
                    $rounded="md"
                    $border
                    $p="none"
                    className="size-7 shrink-0"
                    style={{ backgroundColor: selectedLayer.fill }}
                  />
                  <Input
                    aria-labelledby={fillLabelId}
                    defaultValue={selectedLayer.fill}
                    className="min-w-0 flex-1"
                  />
                </div>
              </div>
            </div>
          ) : null}
        </ShellSidebarBody>
      </ShellSidebar>

      <ShellSidebar
        $side="end"
        $width="3xs"
        aria-label="Tools"
        landmark="aside"
      >
        <ShellSidebarBody>
          <ak.RadioProvider
            value={tool}
            setValue={(value) => {
              const match = tools.find((item) => item.id === value);
              if (match) {
                setTool(match.id);
              }
            }}
          >
            <ak.RadioGroup
              aria-label="Tools"
              render={<ButtonGroup $layout="vertical" $gap="md" />}
            >
              {tools.map((item) => (
                <ak.Radio
                  key={item.id}
                  value={item.id}
                  aria-label={item.label}
                  // Renders the radio role before hydration.
                  type="button"
                  render={<Button $selectedOffset={2} />}
                >
                  <ButtonSlot>
                    <item.icon aria-hidden />
                  </ButtonSlot>
                </ak.Radio>
              ))}
            </ak.RadioGroup>
          </ak.RadioProvider>
        </ShellSidebarBody>
      </ShellSidebar>

      <ShellFooter $p={2}>
        <ShellStart>
          <span className="tabular-nums ak-ink-70">Zoom 100%</span>
        </ShellStart>
        <ShellCenter>
          <span className="tabular-nums ak-ink-70">
            X {cursor.x}, Y {cursor.y}
          </span>
        </ShellCenter>
        <ShellEnd>
          <Badge $layer="success">
            <BadgeSlot aria-hidden>
              <IconCheck />
            </BadgeSlot>
            <BadgeLabel>Saved</BadgeLabel>
          </Badge>
        </ShellEnd>
      </ShellFooter>
    </Shell>
  );
}

const modes: { id: Mode; label: string }[] = [
  { id: "design", label: "Design" },
  { id: "prototype", label: "Prototype" },
  { id: "inspect", label: "Inspect" },
];

const tools: Tool[] = [
  { id: "move", label: "Move", icon: IconPointer },
  { id: "frame", label: "Frame", icon: IconFrame },
  { id: "rectangle", label: "Rectangle", icon: IconSquare },
  { id: "text", label: "Text", icon: IconTypography },
  { id: "pen", label: "Pen", icon: IconBallpen },
  { id: "hand", label: "Hand", icon: IconHandStop },
];

const layers: Layer[] = [
  {
    id: "navbar",
    name: "Navbar",
    icon: IconFrame,
    x: 0,
    y: 0,
    width: 1440,
    height: 72,
    fill: "#ffffff",
  },
  {
    id: "headline",
    name: "Headline",
    icon: IconTypography,
    x: 96,
    y: 168,
    width: 640,
    height: 120,
    fill: "#111827",
  },
  {
    id: "subcopy",
    name: "Subcopy",
    icon: IconTypography,
    x: 96,
    y: 312,
    width: 480,
    height: 56,
    fill: "#6b7280",
  },
  {
    id: "button",
    name: "Shop button",
    icon: IconSquare,
    x: 96,
    y: 400,
    width: 168,
    height: 48,
    fill: "#f97316",
  },
  {
    id: "image",
    name: "Hero image",
    icon: IconPhoto,
    x: 720,
    y: 120,
    width: 624,
    height: 420,
    fill: "#dfe4ea",
  },
  {
    id: "features",
    name: "Feature cards",
    icon: IconFrame,
    x: 96,
    y: 520,
    width: 1248,
    height: 160,
    fill: "#f5f5f4",
  },
];

const featureCards = [
  { title: "Free delivery", text: "On orders over $60" },
  { title: "30-day returns", text: "No questions asked" },
  { title: "Pick up today", text: "Ready in two hours" },
];
