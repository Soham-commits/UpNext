# Running UpNext

The landing page lives at `/` and the workspace at `/app/`. The app needs its Node server for job boards, files, sessions and routines. A static upload of `dist/` only serves the interface.

## Keep searches running

Use Node.js 24 or newer and one always-on server with a persistent private volume. Run `npm ci`, `npm run build` and `npm start`. Keep the process running with your host’s service manager. The defaults listen on [localhost:4173](http://localhost:4173). Before exposing the service, place it behind a trusted HTTPS reverse proxy that preserves the original Host header. Keep the server and database restricted to trusted users.

| Setting | Purpose |
| --- | --- |
| `HOST` and `PORT` | The listening address and port. Defaults are `localhost` and `4173`. |
| `UPNEXT_DATA_DIR` | Private, writable directory for SQLite. Defaults to `.upnext/`. Keep it outside the public files. |
| `UPNEXT_HTTPS=1` | Set when serving through HTTPS so session cookies require secure connections. |

The worker checks schedules every 30 seconds in the chosen time zone. It can catch up later the same day. A routine can search, save matches or prepare drafts. It never submits an application or sends an email. If the only server is your laptop, closing or shutting it down stops the worker. An always-on host lets the laptop stay off.

## Using your workspace

- To use another device, create a private code in **Profile → Access & data**. Open the same server on that device and choose **Open workspace**. Keep the code private. Replacing it leaves existing sessions signed in.
- Separate sessions keep workspaces distinct. The server stores profiles, documents, drafts and job history in SQLite. The host operator can read this data. Use a trusted host with encrypted storage and protect backups. Export or delete your workspace under **Access & data**.
- **Job sources** include a starter set of company boards. Add more under **Job preferences**, for example `greenhouse:stripe` or `lever:company` with the actual board name. LinkedIn, Naukri and Wellfound open separately. Bring links back to UpNext and enter missing details by hand.
- **Profile imports** accept a résumé or LinkedIn PDF, DOCX or TXT up to 5 MB, plus public GitHub details. Check extracted values before saving. Scanned files may require manual entry.
- **Email and AI** are optional. In **Profile → Connections & AI**, enter a [Gmail app password](https://support.google.com/accounts/answer/185833) or your [OpenAI key](https://platform.openai.com/api-keys). Both stay in tab memory and pass through the server only when used. Review each request. Provider charges may apply. A mail app draft requires you to attach files yourself.
- **Form filling** uses an optional desktop browser helper available from the same screen. Transfer only selected contact details to a supported Greenhouse or Lever form. Review and submit on the employer’s website. UpNext asks you to confirm before recording an application.

## Checks

`npm test` runs the domain, storage and scheduling checks. `npm run test:e2e` uses a local installation of Chrome and an isolated in-memory workspace to check the built app. No account credentials are needed.
