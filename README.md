# UpNext

**Find openings, apply and keep track of the next step.** UpNext is a free, local job search assistant. Browse without an account. Sign in on your computer to keep a private shortlist, résumé and application history.

[Download UpNext for local use](https://github.com/Soham-commits/UpNext/releases/latest/download/UpNext-local.zip) · [How job search and live forms work](docs/job-sources.md)

![UpNext’s dashboard on a laptop and a swipe through real openings on a phone](docs/images/upnext.jpg)

## Find roles that fit

- **Set your search once.** Choose roles and locations. Filters and routines narrow those choices across more than 580 employer boards on Greenhouse, Lever, Ashby, Workable, SmartRecruiters and Recruitee, plus Unstop, Himalayas and Amazon Jobs. Add more companies by pasting a supported careers link.
- **Swipe or use your keyboard.** Left passes, right starts an application and a tap or ↑ opens details. On desktop, you can also switch to a list.
- **Watch the form fill.** Review selected answers, attach a résumé and take control at any step. Some portals require their own browser window. Only mark a job **Applied** after the employer confirms.
- **Follow up.** Save drafts, notes and reminders. AI and Gmail are optional. Pick the kind of email and the address, and AI writes the rest in your words. On your own copy, routines run while your computer is awake and UpNext is open. A routine can also apply for you.

![Phone views of job preferences, a live opening and the application tracker](docs/images/workspace.jpg)

## Start in two steps

1. Install [Node.js 24 or newer](https://nodejs.org/). For live form filling, have Chrome or Edge installed.
2. Extract the [local ZIP](https://github.com/Soham-commits/UpNext/releases/latest/download/UpNext-local.zip). Open **Start UpNext.command** on Mac or **Start UpNext.cmd** on Windows. On any platform, run `node start.mjs` in the extracted folder.

Keep the terminal open. Try [Live jobs](http://localhost:4173/app/#jobs) or [Internships in India](http://localhost:4173/app/?type=Internship&location=India#jobs). Each classmate runs their own copy. SQLite starts automatically.

### Or clone the newest version

```sh
git clone https://github.com/Soham-commits/UpNext
cd UpNext
npm ci
npm run local
```

Run `git pull` and `npm ci` to update. Your profile stays in the `.upnext` folder inside the clone, so keep that folder. [Storage, recovery and troubleshooting](docs/hosting.md)

## Licence

[MIT](LICENSE). Anyone can use, change and share UpNext.
