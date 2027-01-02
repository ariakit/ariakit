import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  AvatarSlot,
} from "@ariakit/ui/components/avatar.ariakit.react";
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { IconCamera } from "@tabler/icons-react";
import type { ChangeEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { getPhoto } from "../../photos.ts";

const currentPhoto = getPhoto("1531123897727-8f129e1688ce", 80);

export default function Example() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<{ name: string; src: string } | null>(
    null,
  );

  // Free the memory of the chosen file when another one replaces it.
  useEffect(() => {
    if (!photo) return;
    return () => URL.revokeObjectURL(photo.src);
  }, [photo]);

  const openPicker = () => inputRef.current?.click();

  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    setPhoto({ name: file.name, src: URL.createObjectURL(file) });
  };

  return (
    <div className="flex items-center gap-4 text-sm">
      {/* A larger target for a pointer. Keyboards and screen readers use the
          button. */}
      <Avatar
        $layer="brand"
        $size={20}
        className="cursor-pointer"
        onClick={openPicker}
      >
        <AvatarImage {...(photo ? { src: photo.src } : currentPhoto)} />
        <AvatarFallback>LO</AvatarFallback>
        <AvatarSlot $layer="brand">
          <IconCamera aria-hidden />
        </AvatarSlot>
      </Avatar>
      <div className="grid justify-items-start gap-2">
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg"
          aria-label="Photo"
          hidden
          onChange={onChange}
        />
        <Button $lightnessPush onClick={openPicker}>
          Change photo
        </Button>
        <p role="status" className="ak-ink-70">
          {photo ? `Selected ${photo.name}` : "JPG or PNG"}
        </p>
      </div>
    </div>
  );
}
