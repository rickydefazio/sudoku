export interface Streak {
  current: number;
  longest: number;
  lastPlayed: string | null;
}

export const emptyStreak: Streak = { current: 0, longest: 0, lastPlayed: null };

export function localDate(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join("-");
}

export function readStreak(value?: Streak): Streak {
  if (!value) return emptyStreak;
  const { current, longest, lastPlayed } = value;
  if (
    !Number.isSafeInteger(current) || current < 1 ||
    !Number.isSafeInteger(longest) || longest < current ||
    typeof lastPlayed !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(lastPlayed) ||
    !Number.isFinite(Date.parse(lastPlayed)) ||
    new Date(lastPlayed).toISOString().slice(0, 10) !== lastPlayed
  ) return emptyStreak;
  return { current, longest, lastPlayed };
}

export function getCurrentStreak(streak: Streak, today: string) {
  if (streak.lastPlayed === today) return streak.current;
  // Shift the calendar label in UTC so local daylight saving transitions have no effect.
  const yesterday = new Date(today);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  return streak.lastPlayed === yesterday.toISOString().slice(0, 10) ? streak.current : 0;
}

export function recordParticipation(streak: Streak, today: string): Streak {
  if (streak.lastPlayed === today) return streak;
  const current = getCurrentStreak(streak, today) + 1;
  return { current, longest: Math.max(current, streak.longest), lastPlayed: today };
}
