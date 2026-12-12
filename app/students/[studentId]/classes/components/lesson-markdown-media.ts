import type { Root } from "mdast";
import { visit } from "unist-util-visit";

function parseMediaUrl(value: string) {
  try {
    const url = new URL(value.trim());
    return (url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}

export function renderLessonMedia() {
  return (tree: Root) => {
    visit(tree, "leafDirective", (node) => {
      if (node.name !== "audio" && node.name !== "video") return;
      const href = parseMediaUrl(node.attributes?.src ?? "");
      node.data = href ? { hName: "a", hProperties: { href, dataMediaType: node.name } } : { hName: "span" };
      if (href && node.children.length === 0) node.children.push({ type: "text", value: href });
    });
  };
}
