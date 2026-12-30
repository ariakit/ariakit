import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  AvatarSlot,
} from "@ariakit/ui/components/avatar.ariakit.react";
import {
  Nav,
  NavLink,
  NavLinkContent,
  NavLinkDescription,
  NavLinkLabel,
  NavSlot,
} from "@ariakit/ui/components/nav.ariakit.react";
import { getPhoto } from "../../photos.ts";

interface Conversation {
  name: string;
  initials: string;
  photo?: string;
  message: string;
  unread: number;
}

const conversations: Conversation[] = [
  {
    name: "Ines Laurent",
    initials: "IL",
    photo: "1438761681033-6461ffad8d80",
    message: "Can you look at the draft?",
    unread: 3,
  },
  {
    name: "Tom Becker",
    initials: "TB",
    message: "The build is green again.",
    unread: 12,
  },
  {
    name: "Omar Reyes",
    initials: "OR",
    photo: "1507003211169-0a1dd7228f2d",
    message: "Thanks, that works.",
    unread: 0,
  },
];

export default function Example() {
  return (
    <Nav aria-label="Messages" className="w-72 max-w-full text-sm">
      {conversations.map((conversation) => (
        <NavLink key={conversation.name} href={`#${conversation.initials}`}>
          <NavSlot $kind="box" $size="xl" $rowSpan={2}>
            <Avatar $layer="brand" $hue="blue">
              {conversation.photo && (
                <AvatarImage {...getPhoto(conversation.photo, 40)} />
              )}
              <AvatarFallback>{conversation.initials}</AvatarFallback>
              {conversation.unread > 0 && (
                <AvatarSlot $kind="text" $layer="danger" $floating="top-end">
                  {conversation.unread}
                </AvatarSlot>
              )}
            </Avatar>
          </NavSlot>
          <NavLinkContent>
            <NavLinkLabel>
              {conversation.name}{" "}
              {/* The avatar is decorative, so the name of the link has the
                    count too. */}
              {conversation.unread > 0 && (
                <span className="sr-only">({conversation.unread} unread)</span>
              )}
            </NavLinkLabel>
            <NavLinkDescription>{conversation.message}</NavLinkDescription>
          </NavLinkContent>
        </NavLink>
      ))}
    </Nav>
  );
}
