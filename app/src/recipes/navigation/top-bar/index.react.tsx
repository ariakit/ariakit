import { Avatar } from "@ariakit/ui/components/avatar.ariakit.react";
import {
  Button,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import { Nav } from "@ariakit/ui/components/nav.ariakit.react";
import {
  Shell,
  ShellHeader,
  ShellStart,
  ShellCenter,
  ShellEnd,
  ShellMain,
  ShellMainBody,
  ShellMainIntro,
} from "@ariakit/ui/components/shell.ariakit.react";
import {
  SkeletonBox,
  SkeletonLine,
} from "@ariakit/ui/components/skeleton.ariakit.react";
import {
  SlotFrame,
  SlotFrameSlot,
  SlotFrameText,
} from "@ariakit/ui/components/slot-frame.ariakit.react";
import { IconBell, IconHexagon } from "@tabler/icons-react";
import { useLocation } from "react-router";
import { ExampleRouter, RouterNavLink } from "../router.react.tsx";

const pages = ["Overview", "Projects", "Deployments", "Analytics", "Settings"];

function getPath(page: string) {
  return `/${page.toLowerCase()}`;
}

function Page() {
  const { pathname } = useLocation();
  const current = pages.find((page) => pathname === getPath(page));
  return (
    <Shell>
      <ShellHeader $blur>
        <ShellStart>
          <SlotFrame $p={2} className="font-semibold">
            <SlotFrameSlot $size="lg" aria-hidden>
              <IconHexagon stroke={1.5} />
            </SlotFrameSlot>
            <SlotFrameText>Acme</SlotFrameText>
          </SlotFrame>
        </ShellStart>
        <ShellCenter>
          {/* Stretch the navigation to place the bar on the header's bottom
              edge. Let links scroll when space runs out. */}
          <Nav aria-label="Main" $layout="horizontal" $p="none" bar>
            {pages.map((page) => (
              <RouterNavLink key={page} to={getPath(page)} text={page} />
            ))}
          </Nav>
        </ShellCenter>
        <ShellEnd>
          <Button aria-label="Notifications">
            <ButtonSlot>
              <IconBell aria-hidden />
            </ButtonSlot>
          </Button>
          <Button aria-label="Account" className="rounded-full p-0">
            <ButtonSlot $kind="box">
              <Avatar $layer="brand">MR</Avatar>
            </ButtonSlot>
          </Button>
        </ShellEnd>
      </ShellHeader>
      <ShellMain $maxWidth="64rem">
        <ShellMainIntro>
          <Heading>{current}</Heading>
        </ShellMainIntro>
        <ShellMainBody>
          <div aria-hidden className="grid gap-4">
            <div className="grid grid-cols-3 gap-4">
              <SkeletonBox $rounded="xl" className="h-24" />
              <SkeletonBox $rounded="xl" className="h-24" />
              <SkeletonBox $rounded="xl" className="h-24" />
            </div>
            <SkeletonBox $rounded="xl" className="h-56" />
            <SkeletonLine className="w-full" />
            <SkeletonLine className="w-2/3" />
          </div>
        </ShellMainBody>
      </ShellMain>
    </Shell>
  );
}

export default function Example() {
  return (
    <ExampleRouter initialPath="/overview">
      <Page />
    </ExampleRouter>
  );
}
