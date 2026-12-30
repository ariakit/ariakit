import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@ariakit/ui/components/avatar.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  Nav,
  NavGroup,
  NavGroupLabel,
  NavLinkContent,
  NavLinkDescription,
  NavLinkLabel,
  NavList,
  NavSlot,
} from "@ariakit/ui/components/nav.ariakit.react";
import type { LucideIcon } from "lucide-react";
import { Disc3, Heart, House, ListMusic, Mic, Search } from "lucide-react";
import { getPhoto } from "../../photos.ts";
import { ExampleRouter, RouterNavLink } from "../router.react.tsx";

interface Item {
  title: string;
  description: string;
  // Shows on its own, or until the photo loads.
  icon: LucideIcon;
  hue?: "orange" | "green" | "cyan" | "blue" | "magenta";
  photo?: string;
  // Artists show a round photo instead of square cover art.
  artist?: boolean;
}

const library: Item[] = [
  {
    title: "Liked Songs",
    description: "Playlist · 1,204 songs",
    icon: Heart,
    hue: "blue",
  },
  {
    title: "Daily Mix 3",
    description: "Playlist · Made for you",
    icon: ListMusic,
    hue: "green",
  },
  {
    title: "Night Drive",
    description: "Album · Luna Novak",
    icon: Disc3,
    hue: "magenta",
    photo: "1519681393784-d120267933ba",
  },
  {
    title: "Luna Novak",
    description: "Artist",
    icon: Mic,
    photo: "1534528741775-53994a69daeb",
    artist: true,
  },
  {
    title: "Road Trip",
    description: "Playlist · 42 songs",
    icon: ListMusic,
    hue: "orange",
    photo: "1469854523086-cc02fe5d8800",
  },
  {
    title: "Halo Parade",
    description: "Artist",
    icon: Mic,
    photo: "1493225457124-a3eb161ffa5f",
    artist: true,
  },
];

function getPath(title: string) {
  return `/${title.toLowerCase().replaceAll(/\W+/g, "-")}`;
}

export default function Example() {
  return (
    <ExampleRouter initialPath={getPath("Liked Songs")}>
      <Frame $lighten={0.5} $rounded="2xl" $border $p={2} className="w-72">
        <Nav aria-label="Music" list={false} $cover>
          <NavList>
            <RouterNavLink to={getPath("Home")}>
              <NavSlot>
                <House />
              </NavSlot>
              <NavLinkLabel>Home</NavLinkLabel>
            </RouterNavLink>
            <RouterNavLink to={getPath("Search")}>
              <NavSlot>
                <Search />
              </NavSlot>
              <NavLinkLabel>Search</NavLinkLabel>
            </RouterNavLink>
          </NavList>
          <NavGroup>
            <NavGroupLabel>Your library</NavGroupLabel>
            <NavList>
              {library.map((item) => (
                <RouterNavLink key={item.title} to={getPath(item.title)}>
                  {/* A two-row slot spans the title and the description. */}
                  <NavSlot $kind="box" $size="xl" $rowSpan={2}>
                    {/* Cover art takes the full color of its hue, not the tint
                        of an avatar for a person. */}
                    <Avatar
                      $rounded={item.artist ? "full" : "md"}
                      $layer={item.artist ? undefined : "brand"}
                      $hue={item.hue}
                      $mix={item.artist ? undefined : false}
                    >
                      {item.photo && (
                        <AvatarImage {...getPhoto(item.photo, 48)} />
                      )}
                      <AvatarFallback>
                        <item.icon />
                      </AvatarFallback>
                    </Avatar>
                  </NavSlot>
                  <NavLinkContent>
                    <NavLinkLabel>{item.title}</NavLinkLabel>
                    <NavLinkDescription>{item.description}</NavLinkDescription>
                  </NavLinkContent>
                </RouterNavLink>
              ))}
            </NavList>
          </NavGroup>
        </Nav>
      </Frame>
    </ExampleRouter>
  );
}
