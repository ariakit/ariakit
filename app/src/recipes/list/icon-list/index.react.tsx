import { List, ListItem } from "@ariakit/ui/components/list.ariakit.react";
import {
  IconDatabase,
  IconHistory,
  IconLifebuoy,
  IconUsers,
} from "@tabler/icons-react";

export default function Example() {
  return (
    <List $marker="icon" className="w-80 max-w-full">
      <ListItem icon={<IconUsers aria-hidden />}>
        Up to 10 team members
      </ListItem>
      <ListItem icon={<IconDatabase aria-hidden />}>50 GB of storage</ListItem>
      <ListItem icon={<IconHistory aria-hidden />}>
        30 days of version history
      </ListItem>
      <ListItem icon={<IconLifebuoy aria-hidden />}>Email support</ListItem>
    </List>
  );
}
