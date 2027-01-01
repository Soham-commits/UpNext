# Running UpNext

## On your own computer

Install [Node.js 24 or newer](https://nodejs.org/). Use one of these options.

| Copy | Start | Where your data lives by default |
| --- | --- | --- |
| Classmate ZIP | Extract the whole folder. Open `Start UpNext.command` on macOS, `Start UpNext.cmd` on Windows, or run `node start.mjs` on any platform. | `.upnext/` in your home directory |
| Source repository | Run `npm ci` once and `npm run local` to build and open. The Mac and Windows launchers can do both on first use. | `.upnext/` inside the project |
| Developer preview | Run `npm run dev -- --host localhost --port 4173 --strictPort` for live edits. | Same project directory as the source build |

Use Chrome or Edge for the live application browser. Other browsers can browse, save and track jobs. Keep the terminal open. Use [Live jobs](http://localhost:4173/app/#jobs) to browse or [Get started](http://localhost:4173/app/) to create a profile. Stop with Ctrl+C. On macOS, double-click the project’s `Start UpNext.command` after the first install to reopen the same profiles you used during development. If port 4173 is busy, check for an existing UpNext window before starting another copy. If a launcher doesn't open, run the command for your copy in a terminal.

The [classmate ZIP](https://github.com/Soham-commits/UpNext/releases/latest/download/UpNext-local.zip) contains the built app and server dependencies. It needs no npm install or account with a hosting provider. To build a new ZIP from the source, run `npm run package:local`. Share only the original `release/UpNext-local.zip`. Never share your data directory, export ZIP, credentials or access code.

## Profiles and privacy

- Search without signing in. Save jobs, searches, files, drafts, reminders and routines with a local username and passphrase. No email address or AI key is required.
- Sign out from the sidebar, mobile menu or **Profile → Access & data** when finished. An independent tab starts signed out. Reloading the same tab keeps its current session until it expires. A duplicated tab may share that session. Sign-ins expire after 24 hours.
- Create an optional private recovery code under **Access & data** and store it safely. Use **Sign in → Use an access code** on the same installation. Creating a new code invalidates the old code and signs out other sessions. If you forget your passphrase, sign in with the access code, then use **Change passphrase → Use access code instead**. This signs out other sessions and cancels the old code. Create a fresh one to keep a backup. There is no online password reset.
- Upgrading from an older browser-only version? Use your existing code, or in the original browser choose **Sign in → Protect my profile from an earlier version** if available. Previous practice entries are excluded from searches, trackers, routines and outreach. Their notes are available in the owner's export.
- Export your workspace or permanently delete it from **Access & data**. An export contains documents and personal details. It is for your records. To move an installation, stop UpNext first and privately back up its entire data directory. Different data directories have different profiles.
- The database is created automatically as `upnext.sqlite`. Public job data is cached separately from private workspace data. Local SQLite data and documents are readable by the computer account that runs UpNext. Passphrases are salted and hashed. Use a trusted device, separate operating system accounts where appropriate, disk encryption and protected backups. The app doesn't synchronize between installations.

## Finding and applying

Choose roles and locations in **Profile → Job preferences**. Search filters narrow your choices. If a listing is outside your preferences, you can still inspect its supported URL via **Add job**. UpNext checks the posting with its provider before saving.

See [Job sources and live applications](job-sources.md) for provider coverage, freshness limits and the step-by-step application flow.

- Upload a résumé or LinkedIn export as PDF, DOCX or TXT up to 5 MB, or import public GitHub details. Review extracted fields. Scans may need manual entry.
- Swipe right or choose **Apply** to start preparing. On a supported form, check the live browser view, review what to share, pause or take control, then decide whether to submit. Other applications open on the employer’s site. A form session can close after 15 minutes of inactivity. Save your draft before leaving.
- The optional desktop helper in **Profile → Connections & AI** transfers selected contact details to supported forms. Keep the draft open. The helper checks the original tab again before filling and stores only transfer references and field names for up to ten minutes. Changing profiles, closing or reloading the draft cancels the transfer. Review and submit on the employer’s site yourself. Use **I’ve submitted it** after the employer confirms.
- Connect Gmail and AI once in **Profile → Connections & AI**. UpNext signs in to Gmail, or asks the AI for one word, before it saves anything. A connection stays with the profile until you disconnect it. The hosted app encrypts it with the profile. A local copy keeps it in the SQLite file. It is never sent back to the browser or included in an export.
- Gmail needs a [Google app password](https://support.google.com/accounts/answer/185833). AI needs a [Google Gemini key](https://aistudio.google.com/apikey), which has a free plan, or an [OpenAI key](https://platform.openai.com/api-keys), which is billed. Google may use free-plan requests to improve its products.
- With **Write open answers for me** on, UpNext answers questions such as “Why do you want to join us?” itself. Without AI it uses your own summary and the skills a posting shares with you. With AI it sends your name, city, summary, skills, experience and education, plus the question and posting, never your email, phone or saved answers. It also answers screening questions: what you built, how well you know a tool, how something works or how you’d approach a problem. For these it adds your résumé’s text, with email and phone removed, and your profile links. Anything about you needs a matching line in your profile or résumé. If a skill you’re asked about isn’t there, the answer says so, and if nothing fits you’re asked. Answers about the subject itself come from the AI’s general knowledge. If an employer says not to use AI, UpNext leaves the writing to you. Pay, visas, legal, health, availability and references are always yours to answer. A required demographic question gets its “prefer not to say” option, or is asked. Every written answer is listed on the job’s page.
- **Outreach** needs the kind of email and the address. With AI connected, UpNext writes the subject and message, using the posting if you track a job at that company, and **Ask for a change** rewrites it. It refuses a rewrite that adds figures or links from nowhere. Without AI it fills in a plain draft to finish by hand, and the page shows what is missing. The AI also receives your request and, for a follow-up, your earlier message. A sent email with no answer comes back after five days. UpNext can’t see replies, so choose **They replied** to dismiss it.
- **Outreach → Automatic email** writes and sends one email to each address you add, and to addresses printed in postings you save or apply to after turning it on. Choose how many it sends a day. It keeps going with the tab closed: a local copy while UpNext runs, the hosted site at each scheduled check. When opening an email in another app, attach files there yourself.

## Scheduled searches

The worker checks schedules every 30 seconds in the chosen time zone. It can catch up later the same day. It can search, save matches, prepare drafts or apply. Each run takes up to 50 untracked results, skipping passed jobs and explicit graduation-year conflicts. **Find matches and apply for me** needs Auto apply on and your confirmation in the routine. It works while you are signed out, applies only to exact matches, sends each application once, and stops when you pause the routine. Logins, CAPTCHAs and questions it can’t answer wait for you in Notifications. Matches on sites it can’t fill are saved. With Gmail connected, it can email its results to you. The browser tab can close. Local routines pause when your computer sleeps, shuts down or stops running UpNext.

The hosted site needs no open browser. `vercel.json` calls the private function `api/routines.mjs` every 15 minutes, and Vercel may start it up to 15 minutes late. It reads one encrypted index of who has a routine and when it is due, then opens only those accounts. The same check continues applications still in line and automatic email. If the index is missing it is rebuilt from the accounts.

The hosted site keeps accounts in Vercel Blob. The free plan includes 10,000 reads and 2,000 writes a month for everyone together. The index check uses about 2,900 of those reads. To keep a hosted site to yourself, set `VITE_UPNEXT_PRIVATE=1` in the Vercel project and deploy again. Existing profiles still sign in, and nobody can create a new one. Anyone can still browse jobs. For a larger group, let each person run a local copy, which has no such limit.

Another always-on deployment would need a running Node process, a private persistent volume and HTTPS. A static upload cannot run schedules or protect profiles. The local launcher binds to localhost. A phone or classmate on another device cannot use your localhost URL. The application browser accepts only local connections from the same computer. Keep this installation private.

| Server setting | Purpose |
| --- | --- |
| `HOST` and `PORT` | Source server listening address and port. Defaults are `localhost` and `4173`. The ZIP always uses localhost. |
| `UPNEXT_DATA_DIR` | Private writable SQLite directory. Keep outside publicly served files. |
| `UPNEXT_AI_KEY` | Optional Gemini, OpenAI or Vercel AI Gateway key shared by everyone who hasn’t connected their own. `UPNEXT_AI_MODEL` picks the model. |
| `UPNEXT_AT_ONCE` | How many application forms run at the same time, 1 to 8. By default 3, or 5 on your own computer with more than 12 GB of memory. More is faster but uses more memory, and employers see more forms from one address. On the hosted site each form runs its own paid sandbox, and all of them share a 300-second function limit. |
| `UPNEXT_HTTPS=1` | Require secure cookies behind a trusted HTTPS proxy that preserves the original Host header. |

## Source checks

`npm test` covers matching, ingestion, storage, sessions, scheduling and provider safeguards. `npm run test:e2e` uses Chrome with in-memory profiles and offline job fixtures. `npm run test:live` checks public boards in an isolated browser and may open a blank employer form. It blocks form actions, submissions and email. Counts and specific roles vary as boards change. `npm run test:package` tests an extracted copy and profile persistence across restarts.
