import { escapeEmailHtml } from "../templates/cinemaEmail.js";

export const personaliseEmailHtml = (html: string, recipient: { name?: string; email: string }) => html
  .replace(/{{\s*name\s*}}/gi, () => escapeEmailHtml(recipient.name ?? "Subscriber"))
  .replace(/{{\s*email\s*}}/gi, () => escapeEmailHtml(recipient.email));

// Multipart fallback for clients that don't show HTML. Explicit caller text
// (including the filmmaker introduction/opt-out wording) takes precedence.
export function emailPlainText(html: string) {
  const entities: Record<string, string> = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " ", middot: "·", mdash: "—", ndash: "–", rsquo: "’", lsquo: "‘", hellip: "…" };
  return html.replace(/<!--[\s\S]*?-->/g, "").replace(/<(head|style|script)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<div\b[^>]*display\s*:\s*none[^>]*>[\s\S]*?<\/div>/gi, "")
    .replace(/<a\b[^>]*href=["']([^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi, (_, url: string, label: string) => `${label} (${url})`)
    .replace(/<br\s*\/?\s*>/gi, "\n").replace(/<\/(p|h[1-6]|tr|table|div)>/gi, "\n\n").replace(/<[^>]*>/g, "")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
      if (entity.startsWith("#")) { const code = entity[1].toLowerCase() === "x" ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10); return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match; }
      return entities[entity.toLowerCase()] ?? match;
    }).replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}
