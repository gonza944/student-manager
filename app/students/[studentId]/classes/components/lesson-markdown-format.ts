import { fromMarkdown } from "mdast-util-from-markdown";

export const headingLevels = [1, 2, 3, 4, 5] as const;
export type HeadingLevel = (typeof headingLevels)[number];
export type LessonFormat = HeadingLevel | "bold" | "italic" | "bulletedList" | "numberedList" | "link"
  | "checklist" | "quote" | "table" | "codeBlock" | "audio" | "video";

function lineRange(value: string, start: number, end = start) {
  const lineStart = start === 0 ? 0 : value.lastIndexOf("\n", start - 1) + 1;
  const lastSelected = end > start && value[end - 1] === "\n" ? end - 1 : end;
  const nextBreak = value.indexOf("\n", lastSelected);
  return { start: lineStart, end: nextBreak === -1 ? value.length : nextBreak };
}

type MarkdownNode = {
  type: string;
  position?: { start: { offset?: number }; end: { offset?: number } };
  children?: readonly MarkdownNode[];
};

function startsListItem(node: MarkdownNode, offset: number): boolean {
  if (node.position) {
    const { start, end } = node.position;
    if (offset < (start.offset ?? 0) || offset >= (end.offset ?? Infinity)) return false;
    if (node.type === "listItem" && start.offset === offset) return true;
  }
  return node.children?.some((child) => startsListItem(child, offset)) ?? false;
}

function replaceSelection(
  textarea: HTMLTextAreaElement,
  text: string,
  start: number,
  end: number,
  selectionStart: number,
  selectionEnd = selectionStart,
) {
  textarea.setRangeText(text, start, end);
  textarea.focus();
  textarea.setSelectionRange(start + selectionStart, start + selectionEnd);
}

export function applyLessonFormat(
  textarea: HTMLTextAreaElement,
  format: LessonFormat,
  exampleLabel: string,
) {
  const { value, selectionStart: start, selectionEnd: end } = textarea;
  const selected = value.slice(start, end);

  if (format === "bold" || format === "italic") {
    const marker = format === "bold" ? "**" : "*";
    const content = selected.trim();
    if (selected && !content) return;
    const leading = selected.slice(0, selected.length - selected.trimStart().length);
    const trailing = selected.slice(selected.trimEnd().length);
    const caret = leading.length + marker.length;
    replaceSelection(textarea, leading + marker + content + marker + trailing, start, end, caret, caret + content.length);
    return;
  }

  if (format === "link") {
    const label = (selected || exampleLabel).replace(/([\\[\]])/g, "\\$1").replace(/\n/g, " ");
    const url = "https://example.com";
    const urlStart = label.length + 3;
    replaceSelection(textarea, `[${label}](${url})`, start, end, urlStart, urlStart + url.length);
    return;
  }

  if (format === "audio" || format === "video") {
    const insertAt = lineRange(value, start, end).end;
    const before = value.slice(0, insertAt);
    const after = value.slice(insertAt);
    const leading = before && !before.endsWith("\n\n") ? (before.endsWith("\n") ? "\n" : "\n\n") : "";
    const trailing = after === "\n" || after.startsWith("\n\n") ? "" : "\n";
    const url = format === "audio" ? "https://example.com/audio.mp3" : "https://example.com/video.mp4";
    const prefix = `${leading}::${format}[${exampleLabel}]{src="`;
    replaceSelection(textarea, `${prefix}${url}"}${trailing}`, insertAt, insertAt, prefix.length, prefix.length + url.length);
    return;
  }

  if (format === "table" || format === "codeBlock") {
    const insertAt = format === "table" && start !== end ? lineRange(value, start, end).end : start;
    const replaceEnd = format === "table" ? insertAt : end;
    const before = value.slice(0, insertAt);
    const after = value.slice(replaceEnd);
    const leading = before && !before.endsWith("\n\n") ? (before.endsWith("\n") ? "\n" : "\n\n") : "";
    const trailing = after && !after.startsWith("\n\n") ? (after.startsWith("\n") ? "\n" : "\n\n") : "";
    if (format === "table") {
      const table = "|   |   |\n| --- | --- |\n|   |   |";
      replaceSelection(textarea, leading + table + trailing, insertAt, replaceEnd, leading.length + 2);
    } else {
      const longestFence = Math.max(2, ...Array.from(selected.matchAll(/`+/g), (run) => run[0].length));
      const fence = "`".repeat(longestFence + 1);
      const caret = leading.length + fence.length + 1;
      replaceSelection(textarea, `${leading}${fence}\n${selected}\n${fence}${trailing}`, start, end, caret, caret + selected.length);
    }
    return;
  }

  const { start: lineStart, end: lineEnd } = lineRange(value, start, end);
  const lines = value.slice(lineStart, lineEnd).split("\n");
  const prefix = (index: number) => {
    if (typeof format === "number") return "#".repeat(format) + " ";
    switch (format) {
      case "bulletedList": return "- ";
      case "checklist": return "- [ ] ";
      case "quote": return "> ";
      case "numberedList": return `${index + 1}. `;
    }
  };
  const currentMarker = typeof format === "number" ? /^#{1,6}(?:[ \t]+|$)/
    : format === "quote" ? /^>[ \t]*/ : /^(?:[-+*]|[0-9]{1,9}[.)])[ \t]+(?:\[[ xX]\][ \t]+)?/;
  const formatted = lines.map((line, index) => prefix(index) + line.replace(currentMarker, "")).join("\n");
  if (start === end) {
    const removed = lines[0].match(currentMarker)?.[0].length ?? 0;
    const caret = Math.max(0, start - lineStart - removed) + prefix(0).length;
    replaceSelection(textarea, formatted, lineStart, lineEnd, caret);
  } else {
    replaceSelection(textarea, formatted, lineStart, lineEnd, 0, formatted.length);
  }
}

export function continueLessonList(textarea: HTMLTextAreaElement) {
  const { value, selectionStart: start, selectionEnd: end } = textarea;
  if (start !== end) return false;

  const { start: lineStart, end: lineEnd } = lineRange(value, start);
  const line = value.slice(lineStart, lineEnd);
  const item = /^((?:[ \t]*>[ \t]?)*[ \t]*)([-+*]|([0-9]{1,9})([.)]))[ \t]+(\[[ xX]\][ \t]+)?/.exec(line);
  if (!item || start < lineStart + item[0].length) return false;

  const [, prefix, marker, number, punctuation, task] = item;
  const markerStart = lineStart + prefix.length;
  if (!startsListItem(fromMarkdown(value), markerStart)) return false;

  if (!line.slice(item[0].length).trim()) {
    replaceSelection(textarea, "", prefix.includes(">") ? markerStart : lineStart, lineEnd, 0);
    return true;
  }

  const nextMarker = number ? `${Number(number) + 1}${punctuation}` : marker;
  const continuation = `\n${prefix}${nextMarker} ${task ? "[ ] " : ""}`;
  replaceSelection(textarea, continuation, start, end, continuation.length);
  return true;
}
