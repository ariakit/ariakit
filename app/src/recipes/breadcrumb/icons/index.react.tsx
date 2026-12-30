import {
  Breadcrumb,
  BreadcrumbCurrent,
  BreadcrumbLabel,
  BreadcrumbLink,
  BreadcrumbSlot,
} from "@ariakit/ui/components/breadcrumb.ariakit.react";
import { Building2, Folder } from "lucide-react";
import { getPhoto } from "../../photos.ts";

export default function Example() {
  return (
    <Breadcrumb aria-label="Breadcrumb">
      <BreadcrumbLink href="#northwind">
        <BreadcrumbSlot>
          <Building2 />
        </BreadcrumbSlot>
        <BreadcrumbLabel>Northwind</BreadcrumbLabel>
      </BreadcrumbLink>
      <BreadcrumbLink href="#field-photos" separator>
        <BreadcrumbSlot>
          <Folder />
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
