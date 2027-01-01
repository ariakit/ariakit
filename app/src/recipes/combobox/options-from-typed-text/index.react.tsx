import { useComboboxStore } from "@ariakit/react";
import {
  ComboboxField,
  ComboboxInput,
  ComboboxItem,
  ComboboxItemLabel,
  ComboboxItemSlot,
  ComboboxLabel,
  ComboboxPopover,
  ComboboxProvider,
} from "@ariakit/ui/components/combobox.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { useRef, useState } from "react";
import { DAY, formatDuration, formatTime, parseTimes } from "./time.ts";
import type { Time } from "./time.ts";

interface Meeting {
  title: string;
  start: Time;
  end: Time;
}

const otherMeetings: Meeting[] = [
  { title: "Lunch", start: 12 * 60, end: 13 * 60 },
  { title: "Hana and Tom", start: 16 * 60 + 30, end: 17 * 60 },
];

/** Returns times with this many minutes between them. */
function getTimes(from: Time, to: Time, step: number) {
  const length = Math.max(0, Math.ceil((to - from) / step));
  return Array.from({ length }, (_, index) => from + index * step);
}

interface TimeFieldProps {
  label: string;
  value: Time;
  setValue: (value: Time) => void;
  /** The times to show before a person types. */
  suggestions: Time[];
  /** The first time that the field takes. */
  min?: Time;
  /** The last time that the field takes. */
  max?: Time;
  /** Writes a text at the end of an option. */
  getHint?: (time: Time) => string;
}

function TimeField({
  label,
  value,
  setValue,
  suggestions,
  min = 0,
  max = DAY - 1,
  getHint,
}: TimeFieldProps) {
  const popoverRef = useRef<HTMLDivElement>(null);
  // The text while a person types, and null while the field shows its time.
  const [draft, setDraft] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const times = (draft === null ? suggestions : parseTimes(draft)).filter(
    (time) => time >= min && time <= max,
  );

  const commit = (time = value) => {
    setValue(time);
    setDraft(null);
  };

  const combobox = useComboboxStore({
    inputValue: draft ?? formatTime(value),
    setInputValue: setDraft,
    // A text that is no time has no options, so the popup closes.
    open: open && times.length > 0,
    setOpen,
  });

  return (
    <ComboboxProvider store={combobox}>
      <ComboboxField>
        <ComboboxLabel>{label}</ComboboxLabel>
        <ComboboxInput
          // Typing replaces the time, as in a spreadsheet cell. The Tab key
          // selects the text by itself. Safari drops a selection from the focus
          // event when the pointer goes up, so this waits for the click.
          onClick={(event) => {
            if (draft === null) {
              event.currentTarget.select();
            }
          }}
          // A time that a person typed counts, also without a choice from the
          // popup. Any other text goes back to the last time.
          onBlur={(event) => {
            // On iOS, the pressed option takes the focus before its click.
            if (popoverRef.current?.contains(event.relatedTarget)) return;
            commit(draft === null ? value : times[0]);
            // The popup would open again with the first suggestions.
            if (!times.length) {
              setOpen(false);
            }
          }}
          onKeyDown={(event) => {
            if (event.key !== "Tab") return;
            // Tab takes the option that the keys made active. The value is
            // empty when the pointer did it, maybe only on its way out.
            const { activeValue } = combobox.getState();
            const time = times.find((time) => formatTime(time) === activeValue);
            if (time == null) return;
            commit(time);
          }}
          autoSelect={draft === null ? false : "always"}
          className="tabular-nums"
        />
      </ComboboxField>
      <ComboboxPopover
        ref={popoverRef}
        aria-label={`${label} times`}
        className="tabular-nums"
      >
        {times.map((time) => (
          <ComboboxItem
            key={time}
            value={formatTime(time)}
            setValueOnClick={false}
            onClick={() => commit(time)}
          >
            <ComboboxItemLabel $grow>{formatTime(time)}</ComboboxItemLabel>
            {getHint && (
              <ComboboxItemSlot $kind="text" $ink={60}>
                {getHint(time)}
              </ComboboxItemSlot>
            )}
          </ComboboxItem>
        ))}
      </ComboboxPopover>
    </ComboboxProvider>
  );
}

// The height of an hour in the agenda, in rem.
const HOUR_HEIGHT = 3;

interface AgendaProps {
  meeting: Meeting;
}

/** Shows the hours around a meeting, with everything else in them. */
function Agenda({ meeting }: AgendaProps) {
  const firstHour = Math.min(
    19,
    Math.max(0, Math.floor(meeting.start / 60) - 1),
  );
  const getOffset = (time: Time) =>
    `${(time / 60 - firstHour) * HOUR_HEIGHT}rem`;
  return (
    <Frame
      $layer="canvas"
      $border
      $rounded="xl"
      $p="none"
      role="img"
      aria-label={`${meeting.title}, ${formatTime(meeting.start)} to ${formatTime(meeting.end)}`}
      className="relative h-60 overflow-hidden text-xs"
    >
      {getTimes(firstHour, firstHour + 5, 1).map((hour) => (
        <div
          key={hour}
          className="ak-ink-60 absolute inset-x-0 border-t border-(--ak-edge) ps-3 pt-1 tabular-nums"
          style={{ top: getOffset(hour * 60) }}
        >
          {formatTime(hour * 60).replace(":00", "")}
        </div>
      ))}
      {[...otherMeetings, meeting].map((item) => (
        <Frame
          key={item.title}
          $layer={item === meeting ? "brand" : true}
          $lightnessOffset={item !== meeting}
          $rounded="md"
          $p={1}
          className="absolute inset-s-16 inset-e-2 overflow-hidden px-2 font-medium transition-[top,height] duration-200 motion-reduce:transition-none"
          style={{
            top: `calc(${getOffset(item.start)} + 1px)`,
            height: `calc(${getOffset(item.end)} - ${getOffset(item.start)} - 1px)`,
          }}
        >
          {item.title}
        </Frame>
      ))}
    </Frame>
  );
}

export default function Example() {
  const [start, setStart] = useState<Time>(14 * 60);
  const [duration, setDuration] = useState(60);
  const end = start + duration;
  // Most changes are small, so the popup starts an hour before the meeting.
  const firstStart = Math.max(0, Math.floor(start / 30) * 30 - 60);
  return (
    <Frame
      $lighten
      $border
      $rounded="3xl"
      $p={5}
      render={<section aria-label="Portfolio review" />}
      className="grid w-96 max-w-full gap-5 shadow-lg"
    >
      <div className="grid gap-1">
        <p className="text-lg font-semibold">Portfolio review</p>
        <p className="ak-ink-70 text-sm">
          Thursday, {formatDuration(duration)}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <TimeField
          label="Start"
          value={start}
          // The meeting keeps its length when it moves, and ends on the same
          // day.
          setValue={setStart}
          max={DAY - 1 - duration}
          suggestions={getTimes(firstStart, firstStart + 6 * 60, 30)}
        />
        <TimeField
          label="End"
          value={end}
          setValue={(time) => setDuration(time - start)}
          min={start + 15}
          suggestions={getTimes(start + 15, start + 241, 15)}
          getHint={(time) => formatDuration(time - start)}
        />
      </div>
      <Agenda meeting={{ title: "Portfolio review", start, end }} />
    </Frame>
  );
}
