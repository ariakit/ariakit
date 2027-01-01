/** A time of the day as minutes after midnight. */
export type Time = number;

const HOUR = 60;
export const DAY = 24 * HOUR;

/** Writes a time in the 12-hour format, such as 9:30 AM. */
export function formatTime(time: Time) {
  const hours = Math.floor(time / HOUR) % 24;
  const minutes = String(time % HOUR).padStart(2, "0");
  return `${hours % 12 || 12}:${minutes} ${hours < 12 ? "AM" : "PM"}`;
}

/** Writes a length of time, such as 1 h 30 min. */
export function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / HOUR);
  const rest = minutes % HOUR;
  return [hours && `${hours} h`, rest && `${rest} min`]
    .filter(Boolean)
    .join(" ");
}

/**
 * Reads the times that a text can mean. For example, 9 is 9:00 AM or 9:00 PM,
 * and 930p is 9:30 PM. Without minutes, each quarter of the hour is an option.
 */
export function parseTimes(text: string): Time[] {
  const match = text
    .trim()
    .toLowerCase()
    .match(/^(\d{1,2})[:.]?([0-5]\d)?\s?(?:([ap])\.?(?:m\.?)?)?$/);
  if (!match) return [];
  const [, hourText, minuteText, period] = match;
  const hour = Number(hourText);
  if (hour > 23) return [];
  const is24Hour = hour > 12 || hour === 0;
  // AM and PM are only for the hours from 1 to 12.
  if (is24Hour && period) return [];
  const hours: number[] = [];
  if (is24Hour) {
    hours.push(hour);
  } else {
    if (period !== "p") {
      hours.push(hour % 12);
    }
    if (period !== "a") {
      hours.push((hour % 12) + 12);
    }
  }
  // A meeting at 2 is more likely in the afternoon than at night.
  if (hours[0] != null && hours[0] < 7) {
    hours.reverse();
  }
  const minutes = minuteText ? [Number(minuteText)] : [0, 15, 30, 45];
  return hours.flatMap((hour) => minutes.map((minute) => hour * HOUR + minute));
}
