# DayPlan (offline version)

A daily timetable and habit tracker. Users type their own tasks.
**All data is stored on the user's own device in a real SQLite database** (sql.js, saved to IndexedDB).
No server, no login, no hosting cost. Works with no internet.

## Features
- Today: weekday/weekend plan picked automatically, tick boxes, progress bar, streak, current task highlighted
- Tasks: add / edit / delete your own tasks (name, time, weekday / weekend / every day)
- Progress: 7-day chart, weekly average, streak (80% rule)
- Backup: download / copy backup, restore from pasted text (important: data is only on the device)
- Reminders: browser notifications while open; native notifications when built with Capacitor
- Installable PWA, fully offline

## 1. Run it on your computer (Windows, no install needed beyond Python)
```
cd dayplan-offline\www
python -m http.server 8080
```
Open http://localhost:8080  (stop with Ctrl+C)

Use a fresh browser tab or Ctrl+Shift+R after changing code (the service worker caches files).
To reset your data: browser DevTools > Application > Storage > Clear site data.

## 2. Use it on your phone for free
Host the `www` folder on any free static host, e.g. **GitHub Pages** or **Netlify**:
1. Create a GitHub repo, upload the *contents* of `www` (index.html, app.js, ...).
2. Repo Settings > Pages > deploy from the main branch.
3. Open the https link on your phone in Chrome > menu > "Add to Home screen" / "Install app".

## 3. Build the Android app (Capacitor, free)
Install: Node.js LTS, Android Studio (includes the JDK and Android SDK).
```
cd dayplan-offline
npm install
npx cap add android
npx cap sync
npx cap open android
```
In Android Studio: run on your phone (USB debugging) or an emulator.
Edit `appId` in `capacitor.config.json` to something unique first, e.g. `com.yourname.dayplan`.
Also add this line in `android/app/src/main/AndroidManifest.xml` inside <manifest> so reminders
can ring on time:
```
<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
```
(The local-notifications plugin adds the other permissions it needs; see its docs if
reminders are late on some phones: Android may delay alarms when battery saver is on.)

After editing anything in `www`, run `npx cap sync` again.

## 4. Publish on Google Play (later, when you can pay the one-time fee)
1. Create a Play Console developer account.
2. In Android Studio: Build > Generate Signed App Bundle (.aab). Keep your keystore file safe and private.
3. Prepare: 512x512 icon (`www/icon-512.png`), screenshots, short + full description,
   a privacy policy page (say plainly: "all data stays on your device, nothing is collected"),
   and the Data safety form (no data collected).
4. New personal accounts must run a closed test with at least 12 testers for 14 days
   before applying for production. Check the current rules in Play Console Help.
5. Upload to closed testing, wait, apply for production.

## Files
```
www/index.html     page shell
www/app.js         screens, actions, reminders, backup
www/db.js          SQLite (sql.js) + saving to IndexedDB
www/sw.js          offline cache
www/style.css      look (light + dark)
www/sql-wasm.*     SQLite engine (from the sql.js package, MIT license)
capacitor.config.json, package.json   Android wrapper
```

## Database
- tasks(id, name, time 'HH:MM', day_type: weekday|weekend|both)
- log(id, task_id, date 'YYYY-MM-DD', done 0/1)   one row per task per day

## Notes
- Tested in a desktop browser (add/edit/delete, ticks, persistence, streak, charts, backup, offline).
- Native Android reminders (Capacitor Local Notifications) are written but need testing on your phone.
- Ideas for later: sync across phones (Supabase/Firebase), rest-day mode, daily notes, CSV export.
