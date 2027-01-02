import {
  Breadcrumb,
  BreadcrumbCurrent,
  BreadcrumbLabel,
  BreadcrumbLink,
  BreadcrumbSlot,
} from "@ariakit/ui/components/breadcrumb.ariakit.react";
import { IconBuilding, IconFolder } from "@tabler/icons-react";
import { getPhoto } from "../../photos.ts";

export default function Example() {
  return (
    <Breadcrumb aria-label="Breadcrumb">
      <BreadcrumbLink href="#northwind">
        <BreadcrumbSlot>
          <IconBuilding aria-hidden />
        </BreadcrumbSlot>
        <BreadcrumbLabel>Northwind</BreadcrumbLabel>
      </BreadcrumbLink>
      <BreadcrumbLink href="#field-photos" separator>
        <BreadcrumbSlot>
          <IconFolder aria-hidden />
        </BreadcrumbSlot>
        <BreadcrumbLabel>Field photos</BreadcrumbLabel>
      </BreadcrumbLink>
      <BreadcrumbCurrent separator>
        <BreadcrumbSlot>
          <img
            {...getPhoto("1493246507139-91e8fad9978e", 16)}
            alt=""
            className="size-full rounded-xs"
          />
        </BreadcrumbSlot>
        <BreadcrumbLabel>Lake at dawn</BreadcrumbLabel>
      </BreadcrumbCurrent>
    </Breadcrumb>
  );
}
