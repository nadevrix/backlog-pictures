# Privacy policy

Backlog Pictures is a Forge app for Jira. It runs entirely on Atlassian's platform and in your browser. It has no servers of its own.

## What the app reads

- The work item you open it on: summary, description, status, due date, subtasks, linked work items and attachments.
- Images and voice recordings attached to that work item, only when a video uses them.

It reads them with the permissions of the person who is using the app, so nobody sees a work item through the app that they could not already see in Jira.

## What the app stores

- The video recipe of each work item: a small JSON document with the scenes, texts, colors and settings of the video, plus its version number, the time it was saved and the previous recipe, for the Undo button.

This is stored in Forge storage, which Atlassian hosts inside your own site's installation. The app does not store names, email addresses, account IDs or any other personal data.

## What leaves Atlassian

Nothing. The app makes no requests to external services. The video, its music and the voice of the host are generated in your browser, and the exported MP4 is saved straight to your computer. It is not uploaded anywhere.

The texts of a recipe are written by Rovo, Atlassian's own AI, under your site's Rovo terms.

## Deleting your data

Uninstalling the app deletes everything it stored. A new video replaces the recipe of the work item. The one before it is kept for Undo until the next change, and then it is gone.

## Contact

Questions or requests: open an issue at https://github.com/nadevrix/backlog-pictures/issues
