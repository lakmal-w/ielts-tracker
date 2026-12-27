// Builds an .ics file with a daily study reminder and a Sunday review.
// Times are "floating", so they follow the phone's local time zone.
function buildCalendar(time, from, until) {
  const compact = (d) => d.replace(/-/g, '');
  const clock = time.replace(':', '') + '00';
  const d = new Date(`${from}T12:00`);
  d.setDate(d.getDate() + ((7 - d.getDay()) % 7));
  const sunday = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const event = (uid, start, duration, rule, title) => [
    'BEGIN:VEVENT', `UID:${uid}@ielts-tracker`, 'DTSTAMP:20261227T000000Z',
    `DTSTART:${start}`, `DURATION:${duration}`, `RRULE:${rule};UNTIL:${compact(until)}T235959`, `SUMMARY:${title}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${title}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT',
  ];
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ielts-tracker//EN',
    ...event('daily', `${compact(from)}T${clock}`, 'PT3H', 'FREQ=DAILY', 'IELTS study'),
    ...event('sunday', `${sunday}T200000`, 'PT30M', 'FREQ=WEEKLY', 'IELTS weekly review and backup'),
    'END:VCALENDAR', '',
  ].join('\r\n');
}

if (typeof module !== 'undefined') module.exports = { buildCalendar };
