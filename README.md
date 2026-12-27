# IELTS Tracker

A web app for the iPhone Home Screen. No build step: the files in this folder are the app.

## Put it on the iPhone

1. Host this folder on any HTTPS static host.
2. Open the address in **Safari** on the iPhone.
3. Tap **Share**, then **Add to Home Screen**.
4. Open it from the new icon **before** entering anything. The Home Screen app keeps its data separately from Safari.
5. In **Settings**, set the exam date and create the calendar reminders.

## Keep in mind

- Progress is stored only on the phone. Save a backup every Sunday from **Settings**.
- Deleting the icon deletes the progress.
- The study plan is in `plan.js`. Edit it there and upload again.
- `reminders.ics` is the fixed 6:00 version, from 28 December 2026 to 31 March 2027.
