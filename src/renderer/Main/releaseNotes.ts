/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-29
 *  @Filename: releaseNotes.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// Reads the notes of the releases, which are sections of `CHANGELOG.md`. It only knows the
// Markdown that is used there, and leaves the rest as text.

export interface NotesPart {
  text: string;
  style?: 'strong' | 'emphasis' | 'code';
  /** Only for web pages. The other links do not work outside the repository. */
  url?: string;
}

export interface NotesBlock {
  kind: 'heading' | 'item' | 'paragraph';
  /** For the items, how many lists they are inside of. */
  level: number;
  parts: NotesPart[];
}

const PARTS =
  /`([^`]+)`|\[([^\]]+)\]\(([^()\s]+)\)|\*\*([^*]+)\*\*|\b_([^_]+)_\b/g;

export function parseParts(text: string): NotesPart[] {
  const parts: NotesPart[] = [];
  let end = 0;
  for (const match of text.matchAll(PARTS)) {
    const [all, code, linkText, url, strong, emphasis] = match;
    if (match.index > end) parts.push({ text: text.slice(end, match.index) });
    end = match.index + all.length;

    if (code) parts.push({ text: code, style: 'code' });
    else if (strong) parts.push({ text: strong, style: 'strong' });
    else if (emphasis) parts.push({ text: emphasis, style: 'emphasis' });
    else if (/^https?:/.test(url)) parts.push({ text: linkText, url });
    else parts.push({ text: linkText });
  }
  if (end < text.length) parts.push({ text: text.slice(end) });
  return parts;
}

export function parseNotes(notes: string): NotesBlock[] {
  const blocks: { kind: NotesBlock['kind']; level: number; text: string }[] =
    [];
  // The indentation of each of the lists that contain the last item.
  let indents: number[] = [];
  let isNew = true;

  for (const line of notes.split(/\r?\n/)) {
    const text = line.trim();
    const heading = /^#{1,6}\s+(.*)$/.exec(text);
    const item = /^(\s*)[-*]\s+(.*)$/.exec(line);
    const last = blocks.at(-1);

    if (text === '') {
      isNew = true;
    } else if (heading) {
      blocks.push({ kind: 'heading', level: 0, text: heading[1] });
      indents = [];
      isNew = true;
    } else if (item) {
      const indent = item[1].length;
      indents = [...indents.filter((other) => other < indent), indent];
      blocks.push({ kind: 'item', level: indents.length - 1, text: item[2] });
      isNew = false;
    } else if (last && !isNew) {
      // The same paragraph or item, in another line.
      last.text += ` ${text}`;
    } else {
      blocks.push({ kind: 'paragraph', level: 0, text });
      indents = [];
      isNew = false;
    }
  }

  return blocks.map(({ text, ...block }) => ({
    ...block,
    parts: parseParts(text),
  }));
}
