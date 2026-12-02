// Formatting shared by the student feedback panel and the teacher marking views.

const markingDateOpts: Intl.DateTimeFormatOptions = {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
};

/** "1 mark" / "3 marks", or "2 / 5 marks" when the challenge has a maximum */
export const formatMarks = (marks: number, marksMax?: number) =>
  marksMax === undefined
    ? `${marks} ${marks === 1 ? "mark" : "marks"}`
    : `${marks} / ${marksMax} ${marksMax === 1 ? "mark" : "marks"}`;

/**
 * Parse a date from the server. The API sends ISO 8601, but the WebSocket server serialises with
 * Python's str(): "2026-09-27 14:59:00.123456+00:00" (space separator, microseconds), which Safari
 * and some other browsers can't parse. Normalise that to ISO first.
 */
export const parseServerDate = (date: string | null | undefined) => {
  if (!date) return undefined;
  const iso = date
    .trim()
    .replace(/^(\d{4}-\d{2}-\d{2}) (\d)/, "$1T$2")
    .replace(/(\.\d{3})\d+/, "$1");
  const parsed = new Date(iso);
  return isNaN(parsed.getTime()) ? undefined : parsed;
};

/** e.g. "27 Sept, 14:59" (same format as the results view); undefined if missing or unparseable */
export const formatMarkingDate = (date: string | null | undefined) =>
  parseServerDate(date)?.toLocaleString("en-gb", markingDateOpts);

/** e.g. "by jane@school.com, 27 Sept, 14:59"; undefined if neither is known */
export const formatMarkedBy = (
  markedBy: string | null | undefined,
  markedDate: string | null | undefined
) => {
  const date = formatMarkingDate(markedDate);
  if (!markedBy && !date) return undefined;
  return [markedBy ? `by ${markedBy}` : undefined, date]
    .filter(Boolean)
    .join(", ");
};
