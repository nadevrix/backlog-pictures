# Backlog Pictures

**The film studio inside your Jira backlog.** A Rovo agent reads a launch work item and directs a 3D product video. You watch it in the work item, ask for changes in plain words and export it as MP4.

Built with Atlassian Forge for Codegeist 2026.

**[Watch the demo (2 min)](https://youtu.be/HaSU5mFS2BE)** · **[Install on your Jira site](https://developer.atlassian.com/console/install/6e7842a8-2448-4f27-bfb0-33a9cd77d4c3?signature=AYABeKhZs9bqj6D9ug0QsI2U37sAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB4P9ZpBLFNcLiLGlapEW0TwAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDGUS6GMRfk%2BqHs%2BvzgIBEIA7TDnIX%2FCBqyN4f9k1S5fIy%2FteEn%2Bai1Obmloy1SCawqiIAuG9IVjEDNGVBlrN%2Bs4alquUJW55rhXqAx0AB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgFbQfcQ9oZuqYZgCIabLVsUAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQM7jwP29S1XvuI6fWSAgEQgDuugAXCEmEIRzDCXNwzOZKSkCXWDDSziEd8QUmzNegpP26kCWOIu9jan6m%2FrX6XQihRNqMx1mKEp%2FsvmAAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAWGcOpwxP1hR9FM58heQe1EAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAwB5ecIiWf7%2BLHDzCoCARCAO7Ay0FRxBsPimhGhW6A1Or%2BZRQjIjxW6yU7x83Qy6KA3wPapNPgr0CXQa5HoDHX2YTv%2FY8XlasZCeVv4AgAAAAAMAAAQAAAAAAAAAAAAAAAAAFqs%2F9HcoPKk9QELEyF7DFD%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADL9jIu0d76Z40nLgBchdXIHrb8%2BXdnPHVvw9NvB%2BCuWK4adlx8WB8Njavph%2BTEvOoyoVgXvgqOO1GOIRLmx7Ygd6c8%3D&product=jira)** · [Devpost](https://devpost.com/software/backlog-pictures)

[![Backlog Pictures playing a launch video inside a Jira work item](docs/panel.jpg)](https://youtu.be/HaSU5mFS2BE)

## The problem

A launch usually lives in Jira: the brief, the price, the date and the approvals. The video is made somewhere else, by someone who copies those facts by hand. A price changes, a claim gets stronger than Legal allowed, and nobody notices until it is public.

Backlog Pictures makes the video from the work item itself, and keeps checking it against that work item.

## What it does

- **Directs the video with Rovo.** The agent *Backlog Director* picks the product, style, music, cameras and texts from the brief.
- **Checks every fact.** Prices, numbers and web addresses that are not in the work item are marked *Fix*. Rovo receives the same review and corrects its own work.
- **Respects approvals.** While a subtask such as "Legal approval" is open, the exported video says DRAFT and names what is missing.
- **Has a host.** A clapperboard with a face presents the product, with a caption. It says the line that Rovo wrote with a woman's or a man's voice, generated inside the panel. Attach a recording to use your own voice, in any language. The mouth follows the voice.
- **Shows your images.** Attach screenshots, photos or slides and they appear on a large 3D screen, so it also works for a pitch, an app, an event or a job opening.
- **Exports in the browser.** 1080p MP4 in wide, vertical or square, with original music. The video is not uploaded to any server.

## Try it

1. [Install the app](https://developer.atlassian.com/console/install/6e7842a8-2448-4f27-bfb0-33a9cd77d4c3?signature=AYABeKhZs9bqj6D9ug0QsI2U37sAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB4P9ZpBLFNcLiLGlapEW0TwAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDGUS6GMRfk%2BqHs%2BvzgIBEIA7TDnIX%2FCBqyN4f9k1S5fIy%2FteEn%2Bai1Obmloy1SCawqiIAuG9IVjEDNGVBlrN%2Bs4alquUJW55rhXqAx0AB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgFbQfcQ9oZuqYZgCIabLVsUAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQM7jwP29S1XvuI6fWSAgEQgDuugAXCEmEIRzDCXNwzOZKSkCXWDDSziEd8QUmzNegpP26kCWOIu9jan6m%2FrX6XQihRNqMx1mKEp%2FsvmAAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAWGcOpwxP1hR9FM58heQe1EAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAwB5ecIiWf7%2BLHDzCoCARCAO7Ay0FRxBsPimhGhW6A1Or%2BZRQjIjxW6yU7x83Qy6KA3wPapNPgr0CXQa5HoDHX2YTv%2FY8XlasZCeVv4AgAAAAAMAAAQAAAAAAAAAAAAAAAAAFqs%2F9HcoPKk9QELEyF7DFD%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADL9jIu0d76Z40nLgBchdXIHrb8%2BXdnPHVvw9NvB%2BCuWK4adlx8WB8Njavph%2BTEvOoyoVgXvgqOO1GOIRLmx7Ygd6c8%3D&product=jira) on a Jira site that has Rovo. You need to be an admin of the site.
2. Open a work item and write a short brief: what the product is, who it is for, its colors, the price and until when. For example:

   > Nube is a reusable travel cup for people who drink coffee on the way to work. It keeps drinks hot for 6 hours and does not leak. Launch price is $24 until January 31. Brand colors: deep blue #17406D and warm coral #FF7A59.

3. Optional: add a subtask called "Legal approval of claims", and attach your logo as PNG or a short voice recording for the host.
4. Click the apps button under the title of the work item and choose **Backlog Pictures**.
5. Click **Create video with Rovo**. Rovo shows its plan: click **Confirm selected**. If the review finds a problem, Rovo sends a corrected plan to confirm.
6. Watch the video in the panel. Type a change, such as "use calm water and make it vertical", and click **Ask Rovo**.
7. Click **Export draft**. Close the approval subtask and the button becomes **Export MP4**.

**Try the sample** shows a finished video without using Rovo.

Exporting takes about one to five seconds per second of video, depending on the computer. Keep the tab open until it ends.

## How it works

Rovo works with text, so the app gives it "hands" made of text:

```
Work item ──> Rovo agent ──> recipe (JSON) ──> review ──> saved on the work item
                  ^                              │                  │
                  └────── problems to fix ───────┘                  v
                                                     3D engine in the Jira panel ──> MP4
```

| Action | What Rovo does with it |
|---|---|
| `get-campaign` | Reads the brief, prices, due date, attached images and recordings, and approvals |
| `get-catalog` | Learns the products, shapes, materials, cameras, motions, styles, music and limits |
| `create-video` | Saves a recipe and gets a written review |
| `change-scene` | Edits one scene, or the general settings, without rewriting the rest |
| `check-video` | Reads the current recipe and its review |

The review is how an agent that cannot see the video still knows what is wrong with it: a text that covers the product, a line that is too long to read, a price that does not match.

| Folder | Contents |
|---|---|
| `manifest.yml` | The panel, the agent, its actions and the permissions |
| `src/index.js` | Forge functions: agent actions and panel |
| `src/shared` | Recipe rules, layout and review, used by both the server and the panel |
| `resources/director.txt` | Instructions of the agent |
| `static/app/src/main.js` | The panel in the work item |
| `static/app/src/engine` | 3D engine, music, voice of the host and MP4 export |
| `static/app/src/voice` | tiny-voca, the speech model (Apache-2.0) |
| `static/app/src/sim` | Stand-in for Jira, used by `npm run sim` |
| `test` | Tests of the rules, the review, the music and the voice |

The app reads the work item with the permissions of the person who uses it. It stores only the recipe and the one before it (for Undo), in Forge storage. It stores no personal data and has no external servers. See [PRIVACY.md](PRIVACY.md).

## Development

```
npm install
npm --prefix static/app install
npm test
npm run sim      # the panel in a normal browser, without Jira
npm run build
forge register   # once, to use your own app id
forge deploy
forge install
```

## Limits

- The generated voice speaks English. For other languages, attach a recording, or let the host speak in musical syllables while the caption carries the words. Recordings can last up to 14 seconds and weigh up to 1 MB, or 3.5 MB as WAV. Images can weigh up to 3.5 MB.
- The review catches prices, numbers and web addresses that are not in the work item. It does not catch an exaggeration written only in words: that is what the approval is for.
- An approval is a subtask or linked work item whose name mentions approval, sign-off, legal, compliance or brand review. It counts as approved when Jira puts its status in the "done" category, unless the status name is a refusal such as Rejected, Declined, Cancelled or Won't do.
- Products are models built by the engine, not photos. Rovo can build other shapes from parts.
- Exporting needs a browser with WebCodecs, such as a current Chrome, Edge or Firefox. If the browser cannot encode H.264 or HEVC, the file is saved as WebM instead of MP4.

## License

[MIT](LICENSE). Libraries and textures from others are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
