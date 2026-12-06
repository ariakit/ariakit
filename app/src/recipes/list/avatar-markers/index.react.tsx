import { Avatar } from "@ariakit/ui/components/avatar.ariakit.react";
import { List, ListItem } from "@ariakit/ui/components/list.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { BotIcon } from "lucide-react";

interface Person {
  name: string;
  hue: "magenta" | "blue" | "green";
}

interface Activity {
  id: string;
  author: Person | "bot";
  action: string;
  time: string;
  /** The answers to this event, in a list nested in its row. */
  replies?: Activity[];
}

const priya: Person = { name: "Priya Natarajan", hue: "magenta" };
const mateo: Person = { name: "Mateo Silva", hue: "blue" };
const ingrid: Person = { name: "Ingrid Dahl", hue: "green" };

const feed: Activity[] = [
  {
    id: "open",
    author: priya,
    action: "opened this pull request",
    time: "3 days ago",
  },
  {
    id: "review",
    author: mateo,
    action:
      "requested changes because the date picker loses focus when the month changes",
    time: "2 days ago",
    replies: [
      {
        id: "reply",
        author: priya,
        action: "fixed the focus",
        time: "Yesterday",
      },
    ],
  },
  {
    id: "preview",
    author: "bot",
    action: "deployed a preview of this branch",
    time: "Yesterday",
  },
  {
    id: "approve",
    author: ingrid,
    action: "approved these changes",
    time: "Today",
  },
];

function getInitials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("");
}

function getAuthorName(author: Activity["author"]) {
  if (author === "bot") return "Preview bot";
  return author.name;
}

function renderAvatar(author: Activity["author"]) {
  // The content of a box sets its own shape, so the bot gets a square avatar.
  if (author === "bot") {
    return (
      <Avatar $rounded="lg" $layer="brand">
        <BotIcon />
      </Avatar>
    );
  }
  return (
    <Avatar $layer="brand" $hue={author.hue}>
      {getInitials(author.name)}
    </Avatar>
  );
}

interface ActivityListProps {
  activities: Activity[];
  className?: string;
}

function ActivityList({ activities, className }: ActivityListProps) {
  return (
    // A box marker paints no chip, so each avatar fills the marker box. The box
    // spans the first two lines of each row, such as the name and the time. A
    // nested list doesn't inherit these props, so the replies set them too.
    <List
      $marker="box"
      $markerSpan={2}
      $guide
      $itemGap={1}
      className={className}
    >
      {activities.map((activity) => (
        // The marker is decorative, so the text of the row names the author.
        <ListItem key={activity.id} icon={renderAvatar(activity.author)}>
          <p>
            <span className="font-medium">
              {getAuthorName(activity.author)}
            </span>{" "}
            {activity.action}
          </p>
          <Text $size={0.875} render={<p />} $ink={60}>
            {activity.time}
          </Text>
          {activity.replies && <ActivityList activities={activity.replies} />}
        </ListItem>
      ))}
    </List>
  );
}

export default function Example() {
  return <ActivityList activities={feed} className="w-[28rem] max-w-full" />;
}
