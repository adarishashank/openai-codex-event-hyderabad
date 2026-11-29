type Property = { name: string; head: string; value: string };
type Event = { properties: Property[]; uid: string };

function dateValue(property: Property): number {
  const match = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/.exec(property.value);
  if (!match) throw new Error(`Invalid ${property.name} date.`);
  const [, year, month, day, hour = "00", minute = "00", second = "00"] = match;
  const values = [year, month, day, hour, minute, second].map(Number);
  const [y, m, d, h, min, s] = values;
  const time = Date.UTC(y, m - 1, d, h, min, s);
  const date = new Date(time);
  if (y < 1900 || date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d || h > 23 || min > 59 || s > 59) throw new Error(`Invalid ${property.name} date.`);
  if (!match[4] && !/;VALUE=DATE(?:;|$)/i.test(property.head)) throw new Error(`All-day ${property.name} needs VALUE=DATE.`);
  if (match[7] && /;TZID=/i.test(property.head)) throw new Error(`${property.name} combines UTC with a timezone parameter.`);
  return time;
}

export function parseCalendar(content: string): Event[] {
  const lines = content.replace(/\r?\n[ \t]/g, "").split(/\r?\n/).filter(Boolean);
  if (lines[0] !== "BEGIN:VCALENDAR" || lines.at(-1) !== "END:VCALENDAR") throw new Error("Calendar must have a complete VCALENDAR wrapper.");
  if (!lines.includes("VERSION:2.0")) throw new Error("Calendar VERSION:2.0 is required.");
  const stack: string[] = [];
  const events: Event[] = [];
  let current: Property[] | null = null;
  for (const line of lines) {
    const match = /^([A-Za-z][A-Za-z0-9-]*)(;[^:]*)?:(.*)$/.exec(line);
    if (!match) throw new Error("Calendar contains a malformed property.");
    const name = match[1].toUpperCase();
    const value = match[3];
    if (name === "BEGIN") {
      if (value === "VEVENT") { if (current) throw new Error("Nested events are not supported."); current = []; }
      stack.push(value);
    } else if (name === "END") {
      if (stack.pop() !== value) throw new Error("Calendar components are unbalanced.");
      if (value === "VEVENT") {
        if (!current) throw new Error("Calendar event is incomplete.");
        const uid = current.filter(p => p.name === "UID");
        const starts = current.filter(p => p.name === "DTSTART");
        const ends = current.filter(p => p.name === "DTEND");
        if (uid.length !== 1 || !uid[0].value || starts.length !== 1 || ends.length > 1) throw new Error("Each event needs one UID and DTSTART, and at most one DTEND.");
        const start = dateValue(starts[0]);
        if (ends[0]) {
          if (starts[0].head.replace(/^DTSTART/i, "") !== ends[0].head.replace(/^DTEND/i, "") || starts[0].value.endsWith("Z") !== ends[0].value.endsWith("Z")) throw new Error("Event start and end must use the same timezone and date format.");
          if (dateValue(ends[0]) <= start) throw new Error("Event end must be later than its start. Accept related time edits together.");
        }
        events.push({ uid: uid[0].value, properties: current }); current = null;
      }
    } else if (current && stack.at(-1) === "VEVENT") current.push({ name, head: `${match[1]}${match[2] || ""}`, value });
  }
  if (stack.length || !events.length) throw new Error("Calendar must contain at least one complete event.");
  return events;
}

export function validateCalendarChange(original: string, updated: string): void {
  const before = parseCalendar(original);
  const after = parseCalendar(updated);
  if (before.length !== after.length) throw new Error("Calendar edits must preserve the number of events.");
  for (let i = 0; i < before.length; i++) {
    if (before[i].uid !== after[i].uid) throw new Error("Calendar edits must preserve event identifiers.");
    for (const name of ["DTSTART", "DTEND"]) {
      const a = before[i].properties.find(p => p.name === name);
      const b = after[i].properties.find(p => p.name === name);
      if (!!a !== !!b || (a && b && (a.head !== b.head || a.value.endsWith("Z") !== b.value.endsWith("Z")))) throw new Error("Calendar edits must preserve timezone and date representation.");
      if (a && b && a.value !== b.value && before[i].properties.some(p => ["RRULE", "RDATE", "EXDATE", "RECURRENCE-ID"].includes(p.name))) throw new Error("Recurring calendar dates require a calendar application. This prototype leaves them unchanged.");
    }
    for (const name of ["RRULE", "RDATE", "EXDATE", "RECURRENCE-ID", "ATTENDEE", "ORGANIZER", "DTSTAMP"]) {
      const values = (event: Event) => event.properties.filter(p => p.name === name).map(p => `${p.head}:${p.value}`).join("\n");
      if (values(before[i]) !== values(after[i])) throw new Error(`Calendar edits must preserve ${name}.`);
    }
  }
}
