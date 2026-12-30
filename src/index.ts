import joplin from "api";
import { MenuItemLocation, SettingItemType, ToastType } from "api/types";

import { nodeHttp } from "./http";
import { escapeHtml, noteFields } from "./note";
import {
  createClient,
  looksLikeYouTubeVideo,
  SIGN_UP_URL,
  TranscriptApiError,
  type TranscriptClient,
  type TranscriptData,
} from "./shared/client";
import { formatTranscript } from "./shared/format";

const USER_AGENT = "GetYouTubeTranscript-Joplin/0.1.0";
const SECTION = "getyoutubetranscript";
const SETTING = {
  apiKey: "gytApiKey",
  language: "gytLanguage",
  timestamps: "gytTimestamps",
} as const;

let dialogHandle = "";

/** Toasts exist only in newer Joplin builds; a missing toast must never break the command. */
async function toast(message: string, type: ToastType = ToastType.Info) {
  try {
    await joplin.views.dialogs.showToast({ message, type });
  } catch {
    // older app: no toast support
  }
}

async function showError(error: unknown) {
  const message = error instanceof TranscriptApiError ? error.message : "Something went wrong. Please try again.";
  await joplin.views.dialogs.showMessageBox(message);
}

async function readClipboardLink(): Promise<string> {
  try {
    const text = (await joplin.clipboard.readText()).trim();
    return looksLikeYouTubeVideo(text) ? text : "";
  } catch {
    return "";
  }
}

/** Asks for a link, pre-filled from the clipboard. Returns undefined when cancelled. */
async function promptForVideo(): Promise<string | undefined> {
  const prefill = escapeHtml(await readClipboardLink());
  let hint = "";
  for (;;) {
    await joplin.views.dialogs.setHtml(
      dialogHandle,
      // Joplin sizes the dialog from #joplin-plugin-content, a block that otherwise stays at the
      // dialog's 200px starting width; max-content lets it grow to fit the 420px form.
      `<style>#joplin-plugin-content { width: max-content; }</style>
      <form name="video" style="width:420px">
        <p><label for="gyt-url">YouTube link or video ID</label></p>
        <p><input id="gyt-url" name="url" type="text" value="${prefill}" placeholder="https://www.youtube.com/watch?v=..." style="width:100%;box-sizing:border-box" autofocus></p>
        ${hint ? `<p style="color:#c0392b">${hint}</p>` : ""}
      </form>`,
    );
    const result = await joplin.views.dialogs.open(dialogHandle);
    if (result.id !== "ok") return undefined;
    const value = String(result.formData?.video?.url ?? "").trim();
    if (looksLikeYouTubeVideo(value)) return value;
    hint = "Enter a YouTube link or an 11-character video ID.";
  }
}

/** Returns a client, or tells the user how to get a key and returns undefined. */
async function getClient(): Promise<TranscriptClient | undefined> {
  const apiKey = String((await joplin.settings.value(SETTING.apiKey)) ?? "").trim();
  if (!apiKey) {
    await joplin.views.dialogs.showMessageBox(
      `Add your getyoutubetranscript.com API key first: Tools, Options, YouTube Transcript. Get a key at ${SIGN_UP_URL}`,
    );
    return undefined;
  }
  return createClient(apiKey, nodeHttp, USER_AGENT);
}

async function fetchTranscript(video: string): Promise<TranscriptData | undefined> {
  const client = await getClient();
  if (!client) return undefined;
  await toast("Fetching transcript...");
  try {
    return await client.getTranscript(video, {
      language: String((await joplin.settings.value(SETTING.language)) ?? ""),
      timestamps: Boolean(await joplin.settings.value(SETTING.timestamps)),
    });
  } catch (error) {
    await showError(error);
    return undefined;
  }
}

/** Joplin's editor commands differ by editor and version; an unsupported one means "no selection". */
async function selectedText(): Promise<string> {
  try {
    return String((await joplin.commands.execute("selectedText")) ?? "").trim();
  } catch {
    return "";
  }
}

/** A selected link is replaced by its transcript; otherwise ask for a link and insert at the cursor. */
async function insertTranscript() {
  const selection = await selectedText();
  const fromSelection = looksLikeYouTubeVideo(selection);
  const video = fromSelection ? selection : await promptForVideo();
  if (!video) return;

  const data = await fetchTranscript(video);
  if (!data) return;
  // Blank lines around the block: the cursor can be mid-line, and "# Title" is only a heading at a line start.
  const markdown = `\n\n${formatTranscript(data, "markdown").trim()}\n\n`;
  await joplin.commands.execute(fromSelection ? "replaceSelection" : "insertText", markdown);
}

async function createNote() {
  const video = await promptForVideo();
  if (!video) return;
  const data = await fetchTranscript(video);
  if (!data) return;

  const folder = await joplin.workspace.selectedFolder();
  const note = await joplin.data.post(["notes"], null, { ...noteFields(data), parent_id: folder?.id });
  await joplin.commands.execute("openNote", note.id);
  await toast(`Created "${note.title}"`, ToastType.Success);
}

async function showCredits() {
  const client = await getClient();
  if (!client) return;
  try {
    const credits = await client.getCredits();
    await joplin.views.dialogs.showMessageBox(
      `${credits.plan} plan: ${credits.plan_credits_left} plan credits, ${credits.topup_credits_left} top-up credits left`,
    );
  } catch (error) {
    await showError(error);
  }
}

async function registerSettings() {
  await joplin.settings.registerSection(SECTION, {
    label: "YouTube Transcript",
    iconName: "fab fa-youtube",
    description: `Uses your getyoutubetranscript.com API key. Get one at ${SIGN_UP_URL}`,
  });
  await joplin.settings.registerSettings({
    [SETTING.apiKey]: {
      section: SECTION,
      public: true,
      secure: true,
      type: SettingItemType.String,
      value: "",
      label: "API key",
      description: "Saved in your system keychain where available. Never shared with anything but getyoutubetranscript.com.",
    },
    [SETTING.language]: {
      section: SECTION,
      public: true,
      type: SettingItemType.String,
      value: "",
      label: "Caption language",
      description: "A language code such as en, es or ja. Leave empty for English first, then another language the video has.",
    },
    [SETTING.timestamps]: {
      section: SECTION,
      public: true,
      type: SettingItemType.Bool,
      value: false,
      label: "Timestamps",
      description: "Add a clickable timestamp to every line. Same credit cost either way.",
    },
  });
}

joplin.plugins.register({
  onStart: async () => {
    await registerSettings();

    dialogHandle = await joplin.views.dialogs.create("gytVideoDialog");
    await joplin.views.dialogs.setButtons(dialogHandle, [
      { id: "ok", title: "Get transcript" },
      { id: "cancel", title: "Cancel" },
    ]);

    await joplin.commands.register({
      name: "gytInsertTranscript",
      label: "Insert YouTube transcript",
      iconName: "fab fa-youtube",
      execute: insertTranscript,
    });
    await joplin.commands.register({
      name: "gytNewNoteFromTranscript",
      label: "New note from YouTube transcript",
      iconName: "fab fa-youtube",
      execute: createNote,
    });
    await joplin.commands.register({
      name: "gytShowCredits",
      label: "YouTube Transcript: show credit balance",
      execute: showCredits,
    });

    await joplin.views.menuItems.create("gytInsertTranscriptTools", "gytInsertTranscript", MenuItemLocation.Tools);
    await joplin.views.menuItems.create("gytNewNoteTools", "gytNewNoteFromTranscript", MenuItemLocation.Tools);
    await joplin.views.menuItems.create("gytShowCreditsTools", "gytShowCredits", MenuItemLocation.Tools);
  },
});
