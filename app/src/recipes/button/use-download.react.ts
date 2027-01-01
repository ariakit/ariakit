import { useEffect, useState } from "react";

function getStatus(percent: number | null) {
  if (percent == null) return "idle";
  if (percent < 100) return "downloading";
  return "done";
}

/**
 * Plays the part of a download. Replace the timer with the progress events of a
 * real one.
 */
export function useDownload() {
  const [percent, setPercent] = useState<number | null>(null);
  const status = getStatus(percent);
  const downloading = status === "downloading";

  useEffect(() => {
    if (!downloading) return;
    const interval = setInterval(() => {
      setPercent((current) => Math.min(100, (current ?? 0) + 4));
    }, 150);
    return () => clearInterval(interval);
  }, [downloading]);

  return {
    status,
    percent: percent ?? 0,
    start: () => setPercent(0),
    cancel: () => setPercent(null),
  } as const;
}
