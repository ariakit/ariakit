"use client";

import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@ariakit/ui/components/avatar.ariakit.react";
import Image from "next/image";

// A drawn portrait instead of a network image, so the test never waits on the
// network.
const photo =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'%3E%3Crect width='40' height='40' fill='%23f59e0b'/%3E%3Ccircle cx='20' cy='16' r='7' fill='%23fff7ed'/%3E%3Cpath d='M6 40c2-9 7-13 14-13s12 4 14 13z' fill='%23fff7ed'/%3E%3C/svg%3E";

// A path that the server does not have, so the photo fails.
const missingPhoto = "/ariakit-ui-avatar-nextjs-missing-photo.png";

export default function AvatarPage() {
  return (
    <div className="flex gap-3 p-4">
      {/* The image component of Next.js receives the props of AvatarImage, such
          as data-loaded, onLoad, onError, and the ref. The src stays on
          AvatarImage too, so that it knows when the photo changes. */}
      <Avatar aria-label="Maya Rivera" $layer="brand" $size={14}>
        <AvatarImage
          src={photo}
          render={
            <Image src={photo} alt="" width={56} height={56} unoptimized />
          }
        />
        <AvatarFallback>MR</AvatarFallback>
      </Avatar>
      <Avatar aria-label="Noah Patel" $layer="brand" $size={14}>
        <AvatarImage
          src={missingPhoto}
          render={
            <Image
              src={missingPhoto}
              alt=""
              width={56}
              height={56}
              unoptimized
            />
          }
        />
        <AvatarFallback>NP</AvatarFallback>
      </Avatar>
    </div>
  );
}
