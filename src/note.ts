import type { TranscriptData } from "./shared/client";
import { formatTranscript, watchUrl } from "./shared/format";

/**
 * Note body for "New note from YouTube transcript". The shared formatter's "# Title" line is
 * dropped because Joplin stores the title separately and shows it above the body.
 */
export function buildNoteBody(data: TranscriptData): string {
  const markdown = formatTranscript(data, "markdown");
  const heading = `# ${data.title}\n\n`;
  return markdown.startsWith(heading) ? markdown.slice(heading.length) : markdown;
}

export function noteFields(data: TranscriptData) {
  return {
    title: data.title || data.video_id,
    body: buildNoteBody(data),
    source_url: watchUrl(data.video_id),
  };
}

/** Escapes text placed inside the dialog's HTML (the clipboard value can be anything). */
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}
