import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@ariakit/ui/components/avatar.ariakit.react";
import { Badge } from "@ariakit/ui/components/badge.ariakit.react";
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import {
  RadioCard,
  RadioCardGrid,
  RadioCardLabel,
  RadioCardSlot,
  RadioGroup,
} from "@ariakit/ui/components/radio.ariakit.react";
import { useId, useState } from "react";
import { getPhoto } from "../../photos.ts";

interface TimeSlot {
  time: string;
  booked?: boolean;
}

interface Day {
  id: string;
  weekday: string;
  date: string;
  longDate: string;
  times: TimeSlot[];
}

const days: Day[] = [
  {
    id: "tue",
    weekday: "Tue",
    date: "3 Nov",
    longDate: "Tuesday, 3 November",
    times: [
      { time: "09:00" },
      { time: "10:30", booked: true },
      { time: "14:00" },
      { time: "16:00" },
    ],
  },
  {
    id: "wed",
    weekday: "Wed",
    date: "4 Nov",
    longDate: "Wednesday, 4 November",
    times: [
      { time: "08:30" },
      { time: "11:00" },
      { time: "13:30" },
      { time: "17:00", booked: true },
    ],
  },
  {
    id: "thu",
    weekday: "Thu",
    date: "5 Nov",
    longDate: "Thursday, 5 November",
    times: [],
  },
];

function countOpenTimes(day: Day) {
  return day.times.filter((slot) => !slot.booked).length;
}

export default function Example() {
  const headingId = useId();
  const [dayId, setDayId] = useState<string | number | null>("tue");
  const [time, setTime] = useState<string | number | null>(null);
  const day = days.find((item) => item.id === dayId);
  return (
    // The width fits three days and four times in a row, so the cards fill
    // their rows.
    <Frame
      $lighten
      $border
      $rounded="3xl"
      $p={5}
      render={<section aria-labelledby={headingId} />}
      className="grid w-[26rem] max-w-full gap-6 shadow-lg"
    >
      <div className="flex items-center gap-3">
        <Avatar $size={12}>
          <AvatarImage {...getPhoto("1438761681033-6461ffad8d80", 48)} />
          <AvatarFallback>IL</AvatarFallback>
        </Avatar>
        <div>
          <Heading $level={5} id={headingId}>
            Haircut with Ines Laurent
          </Heading>
          <p className="ak-ink-70 text-sm">45 minutes, $38</p>
        </div>
      </div>
      <RadioGroup
        label="Day"
        value={dayId}
        setValue={(value) => {
          setDayId(value);
          // The times belong to a day, so a new day clears the time.
          setTime(null);
        }}
        $gap="lg"
      >
        {/* Leave room above each row and below the group label for overhanging
            badges. */}
        <RadioCardGrid $minItemSize="7rem" $gap="xl">
          {days.map((item) => {
            const openTimes = countOpenTimes(item);
            return (
              <RadioCard
                key={item.id}
                value={item.id}
                disabled={!openTimes}
                $p={2}
              >
                <RadioCardLabel className="text-center">
                  {item.weekday} {item.date}
                </RadioCardLabel>
                <RadioCardSlot $kind="box" $floating>
                  <Badge $kind="solid">
                    {openTimes ? `${openTimes} open` : "Full"}
                  </Badge>
                </RadioCardSlot>
              </RadioCard>
            );
          })}
        </RadioCardGrid>
      </RadioGroup>
      {day && (
        // Each day has its own times, so its group starts fresh.
        <RadioGroup
          key={day.id}
          label={`Time on ${day.longDate}`}
          description="Times in São Paulo time (GMT−3)"
          value={time}
          setValue={setTime}
          $gap="lg"
        >
          {/* Allow the same clearance for badges in the time grid. */}
          <RadioCardGrid $minItemSize="4.5rem" $gap="xl">
            {day.times.map((slot) => (
              <RadioCard
                key={slot.time}
                value={slot.time}
                disabled={slot.booked}
                $p={2}
              >
                <RadioCardLabel className="text-center tabular-nums">
                  {slot.time}
                </RadioCardLabel>
                {slot.booked && (
                  <RadioCardSlot $kind="box" $floating>
                    <Badge $kind="solid">Booked</Badge>
                  </RadioCardSlot>
                )}
              </RadioCard>
            ))}
          </RadioCardGrid>
        </RadioGroup>
      )}
      <Button $layer="brand" disabled={!day || time == null}>
        {day && time != null
          ? `Book ${day.weekday} ${day.date} at ${time}`
          : "Pick a time"}
      </Button>
    </Frame>
  );
}
