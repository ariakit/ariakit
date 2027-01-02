import {
  Breadcrumb,
  BreadcrumbCurrent,
  BreadcrumbLink,
  BreadcrumbSlot,
} from "@ariakit/ui/components/breadcrumb.ariakit.react";
import { IconHome } from "@tabler/icons-react";

export default function Example() {
  return (
    <Breadcrumb aria-label="Breadcrumb">
      <BreadcrumbLink href="#home" aria-label="Home" $hoverOffset>
        <BreadcrumbSlot>
          <IconHome aria-hidden />
        </BreadcrumbSlot>
      </BreadcrumbLink>
      <BreadcrumbLink href="#garden" separator>
        Garden
      </BreadcrumbLink>
      <BreadcrumbLink href="#tools" separator>
        Tools
      </BreadcrumbLink>
      <BreadcrumbCurrent separator>Pruning shears</BreadcrumbCurrent>
    </Breadcrumb>
  );
}
