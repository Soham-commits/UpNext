# Where openings come from

UpNext searches the boards listed in `src/app/domain.js`: company boards from six providers, plus Unstop, Himalayas and Amazon Jobs. Company boards are added once they have been checked live and had current openings in India. Each result keeps the employer’s listing ID, source and original link. Cover images are illustrations. The employer supplies the posting.

| Provider | What UpNext reads | Application route |
| --- | --- | --- |
| [Greenhouse](https://developers.greenhouse.io/job-board.html) | Public board index and job details | Live form on supported Greenhouse-hosted pages and matching embedded applications. Other company pages open separately. |
| [Lever](https://github.com/lever/postings-api) | Published postings and application links | Live form on supported Lever pages |
| [Ashby](https://developers.ashbyhq.com/docs/public-job-posting-api) | Listed jobs from the public posting feed | Live form on supported Ashby pages |
| [Workable](https://help.workable.com/hc/en-us/articles/115012771647-Using-the-Workable-API-to-create-a-careers-page) | Published vacancies from each company’s public widget | Live form on supported Workable pages |
| [SmartRecruiters](https://developers.smartrecruiters.com/reference/v1listpostings) | Pages of public postings and individual descriptions | Employer site |
| [Recruitee](https://docs.recruitee.com/reference/offers) | Published offers with company-specific links | Live form when the published offer includes its standard application page |
| Unstop | Live internships and jobs, up to 1,400 of each | Unstop |
| [Himalayas](https://himalayas.app/api) | Internships and the 800 newest remote jobs open to India | Himalayas |
| Amazon Jobs | Internships and the 1,000 newest openings in India | Amazon |

## Choose what you see

1. Set titles in **Profile → Job preferences**. Use commas for alternatives, such as `Software engineer, Data analyst`. Leave the field empty to explore across professions. Matching uses title words and common variants such as SWE, SDE, VP, CFO, GM and BDM. Use **Companies, keywords & pay** for additional words in a description.
2. Choose your location, job type and boards. Use **Add another board** to check a supported company careers URL or an ID like `lever:paytm`. Save preferences. Use **Add job** for one supported posting instead.
3. Narrow results in **All jobs**. Saved searches and routines also search within your profile. Clearing extra filters returns to your preferences. Change those preferences to widen the search. You can still save an individual verified posting directly.
4. A search with fewer than 60 exact results also shows up to 60 close matches, labelled with the reason: a related role, a job type or pay the employer left out, a missing workplace when you chose on-site, a remote role open to India when you chose an Indian city, or a role outside your profile. Other stated details, locations, keywords and companies still have to match. Close matches are ranked by shared words and seniority: a search for a director or manager puts jobs at that level first and leaves out internships. Routines use exact matches only. Auto apply sends only the card you choose, including a close match.
5. A preferred start month puts stated matches first. Choose **Only show confirmed starts** to hide missing or different months. A graduation year excludes explicit single-year conflicts. Always check the eligibility wording. Pay filters use stated ranges in the same currency and time period. A publication date filter excludes undated results.

## Freshness and coverage

The progress bar counts completed board checks. UpNext removes duplicates, unlisted records, identifiable test posts and known expirations. A withdrawn detail page suppresses the posting for a cache cycle. Your historical applications stay in the tracker. If no board responds, you get a retry. If only some fail, you see which ones.

The local SQLite cache reuses public records for up to 15 minutes. **Refresh** can recheck a board after one minute. A check may use that cache. The live browser checks the posting again before opening it. An employer can still close a job or leave an outdated post online. A public feed alone cannot establish that every listing is legitimate or still hiring.

Each profile can select up to 1,000 boards. Requests to one provider are limited to 16 at a time. If a provider asks for fewer, UpNext stops for a minute and shows its last results from that board, up to six hours old, with their original check time. A search answers after 15 seconds once most boards have replied; the rest finish in the background. SmartRecruiters indexes are limited to 1,500 records per board. For description, workplace or date matching, UpNext checks up to 12 matching details per SmartRecruiters board and flags partial coverage. Open individual roles for the complete description.

Large aggregators also receive employer feeds. [Indeed’s partner guide](https://docs.indeed.com/job-sync-xml) and [LinkedIn’s feed documentation](https://learn.microsoft.com/en-us/linkedin/talent/job-postings/xml-feeds?view=li-lts-2025-04) describe sending jobs to those services. UpNext reads the company feeds listed above. LinkedIn, Naukri and Wellfound are external search shortcuts. LinkedIn in the source list is LinkedIn’s own careers board. Workday sites are not included, because they refuse this kind of search. The app doesn’t claim access to their complete listings.

## Apply with a live view

![A live Greenhouse application in UpNext on a laptop and a phone](images/live-application.jpg)

The interaction follows the [Dots browser handoff](https://help.openai.com/en/articles/20001530-getting-started-with-your-dot). UpNext uses a separate browser on your computer. No OpenAI account or AI key is required.

1. Choose **Apply** or swipe right. Sign in to your local profile if asked. The tracker moves to **Preparing**. On a supported job, UpNext opens a temporary Chrome or Edge window and shows its current view alongside the fields it can read.
2. Check the employer and the proposed answers. Deselect anything you want to keep private. Confirm **Fill selected answers** to share those values one field at a time. You can pause. Attaching a résumé requires separate approval. The site can save an answer or file as soon as you share it.
3. Use **Take control** to edit individual fields. For sign-in, verification or a custom question, open the same browser window when offered. Enter credentials only on the employer’s site. Use **Return control** when you are done. The in-app view pauses during this handoff.
4. Auto apply fills menus, choices and text from your profile, **Common questions** and saved answers. It leaves optional questions blank, accepts required application and privacy terms only if you allowed that, and stops with the name of the first missing answer. It never answers demographic, contract, marketing or signature questions.
5. Keep swiping while Auto apply works. It fills three forms at a time (five on a computer with more than 12 GB of memory) and queues the rest. **Apply to all** does the same for up to 30 exact matches: check the list, remove any you don’t want, and confirm. A job is counted as applied only when the employer’s page confirms it, and each list gives one notification. If a form gets stuck, a pop-up asks only the questions that are still open. When several are waiting, one screen asks each repeated question once and continues every form it answers. “Why us?” questions, consents and, across countries or cities, work-permission questions are asked separately. Answer them, or open the whole form, and select **Give control back**. UpNext finishes that form and submits it once. **Later** leaves it under notifications. If you close the hosted app, the scheduled check carries on with the queue within about 30 minutes.
6. Review every field and any consent terms. When UpNext can identify a single supported submit button, **Review submission** lets you inspect the form and confirm one click. Otherwise, finish directly on the portal. If a submission result is unclear, check the portal or your inbox before trying again. UpNext blocks automatic retries of a confirmed click, including after restart.
7. Select **I’ve submitted it** only after the employer confirms receipt. Auto apply moves a role to **Applied** only when the employer’s page shows a confirmation. The tracker never infers a successful submission from a click.

Keep the application page open. Closing the form, navigating away, signing out or leaving a form idle for 15 minutes can close the temporary browser. Portal edits may be lost. A separate employer link starts a different session. Saved UpNext drafts and tracker notes stay in your profile.
