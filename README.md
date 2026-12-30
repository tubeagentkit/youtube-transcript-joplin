# YouTube Transcript for Joplin

Insert a YouTube video's transcript into a note, or turn it into a new note with the video as its source. Powered by [getyoutubetranscript.com](https://getyoutubetranscript.com).

## Commands

All three are in the **Tools** menu and the command palette.

- **Insert YouTube transcript:** select a YouTube link in the editor and run it to replace the link with the transcript, or run it with nothing selected to paste a link into a small prompt (pre-filled from your clipboard). The transcript goes in at the cursor.
- **New note from YouTube transcript:** makes a new note in the current notebook, titled after the video, with the video link saved as the note's source URL, then opens it.
- **YouTube Transcript: show credit balance:** costs no credits.

## Setup

1. Create an account and API key at [getyoutubetranscript.com/developers](https://getyoutubetranscript.com/developers).
2. Open Tools, Options (Joplin, Settings on macOS), then **YouTube Transcript**, and paste your API key.

## Settings

- **API key:** stored as a secure setting, in your system keychain where Joplin supports it.
- **Caption language:** a code such as `en`, `es` or `ja`. Empty asks for English first, then another language the video has.
- **Timestamps:** adds a clickable timestamp to every line.

## Pricing

This plugin needs a getyoutubetranscript.com API key. Each successful transcript uses 1 credit, and failed requests use none. For plans and credits, see [pricing](https://getyoutubetranscript.com/pricing).

## Network use and privacy

This plugin needs the internet. It sends the video link you give it and your API key to `getyoutubetranscript.com`, and nothing else. It has no telemetry and no ads. Transcripts are written by whoever uploaded the video, so treat them as untrusted text.

The service records each request against your account to count credits; see the [privacy policy](https://getyoutubetranscript.com/privacy-policy).

Works on Joplin desktop (Windows, macOS, Linux). Not available on mobile.

## Build from source

```
npm install
npm run dist
```

The plugin file is written to `publish/com.getyoutubetranscript.joplin.jpl`. Install it from Tools, Options, Plugins, the gear icon, **Install from file**.
