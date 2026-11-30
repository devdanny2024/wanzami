import { randomInt } from "node:crypto";

export type IntroVariant = { id: string; label: string; subject: string; body: string };
export const introVariants: IntroVariant[] = [
  { id: "intro-01", label: "A home for your next story", subject: "An introduction from Wanzami", body: "Hello {{name}},\n\nWe’re the team behind Wanzami, a streaming home for African films and series. We’re reaching out to filmmakers and production teams to explore potential collaborations.\n\nIf you have a completed film or a project you’re considering for distribution, would you be open to a conversation? A title, a trailer link and a little context would be a great place to start." },
  { id: "intro-02", label: "Meet the platform", subject: "Could we introduce Wanzami to your team?", body: "Hello {{name}},\n\nWanzami is built around African stories and the people who make them. We’d like to introduce the platform and learn about the films your team is working with.\n\nAre you the right person to speak with about potential streaming or distribution conversations? If so, we’d be happy to share more and hear what you’re looking for." },
  { id: "intro-03", label: "Start with a trailer", subject: "A film conversation with Wanzami", body: "Hello {{name}},\n\nWe’re getting in touch from Wanzami to connect with filmmakers bringing African stories to the screen.\n\nDo you have a film or series you’d like us to consider for a conversation? You can reply with a trailer or screener link and a brief synopsis. We’ll take it from there and discuss fit and availability with you." },
  { id: "intro-04", label: "For production teams", subject: "Wanzami × your production team", body: "Hello {{name}},\n\nWe’re expanding our conversations with filmmakers and production companies for Wanzami, our African streaming platform.\n\nWe’d welcome an introduction to the person who handles your film catalogue or distribution discussions. If that’s you, would you be open to sharing which titles are currently available for consideration?" },
  { id: "intro-05", label: "A shared audience", subject: "Connecting African stories with viewers", body: "Hello {{name}},\n\nAt Wanzami, we want viewers to discover films that feel close to home and stories that take them somewhere new. We’d like to connect with the teams making those films.\n\nWould a conversation about your work and potential streaming opportunities be useful? Reply with a little about your catalogue, or point us to the best person on your team." },
  { id: "intro-06", label: "Independent voices", subject: "An invitation to connect with Wanzami", body: "Hello {{name}},\n\nWe’re reaching out from Wanzami to introduce ourselves to filmmakers and independent production teams. Our focus is African films, series and the voices behind them.\n\nIf you’re exploring a streaming home for a completed project, we’d be glad to learn more. Would you like to share a short introduction and a link to the work?" },
  { id: "intro-07", label: "Your catalogue", subject: "Let’s talk about your film catalogue", body: "Hello {{name}},\n\nThis is the Wanzami team. We’re starting conversations with filmmakers and rights holders about films and series that could be a good fit for our platform.\n\nAre there titles in your catalogue that you’re open to discussing? If you’re interested, a reply with the titles, trailers and current availability would help us begin." },
  { id: "intro-08", label: "A simple introduction", subject: "Hello from the Wanzami team", body: "Hello {{name}},\n\nWe wanted to introduce Wanzami, an African streaming platform, and open a conversation with your team.\n\nWe’re interested in learning about your films and what you’re looking for in a distribution relationship. If this is relevant to you, would you be open to a short introductory chat? We can arrange a time by email." },
  { id: "intro-09", label: "The people behind the film", subject: "A note for the filmmakers at {{name}}", body: "Hello {{name}},\n\nEvery film starts with people who have a story to tell. We’re reaching out from Wanzami to meet more of those storytellers and explore where our work might connect.\n\nIf your team is open to a discussion about streaming a film or series, we’d like to hear from you. A quick introduction and a trailer link are all we need to start." },
  { id: "intro-10", label: "Open the conversation", subject: "Could your next film conversation be with Wanzami?", body: "Hello {{name}},\n\nWanzami is a home for African cinema, and we’re getting in touch to explore potential filmmaker partnerships.\n\nWe’d be interested in learning about your work, the rights you manage and any films you’re considering for streaming. Is this something you’d be open to discussing with our team?" },
];

export const escapeEmailHtml = (value: string) => value.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]!));
export const personaliseIntro = (value: string, name: string) => value.replace(/{{\s*name\s*}}/gi, name.replace(/[\r\n]+/g, " ").trim() || "there");

// Randomise ties between the least-used variants. A fresh 50-lead day gives
// five slots per variant, shuffled rather than ten unrelated coin flips.
export function pickIntroVariant(variants: IntroVariant[], counts: Record<string, number>, choose = randomInt): IntroVariant {
  if (!variants.length) throw new Error("No introductory templates are available");
  const min = Math.min(...variants.map(item => counts[item.id] || 0));
  const pool = variants.filter(item => (counts[item.id] || 0) === min);
  return pool[choose(pool.length)];
}

export function lagosClock(now: Date) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now).map(part => [part.type, part.value]));
  return { day: `${parts.year}-${parts.month}-${parts.day}`, minute: Number(parts.hour) * 60 + Number(parts.minute) };
}

export function renderIntro(subject: string, body: string, name: string, unsubscribe: string) {
  const rendered = personaliseIntro(body, name);
  const signature = "Wanzami Filmmaker Partnerships\nAfrican stories. Global stage.\nhttps://www.wanzami.tv/creators";
  const text = `${rendered}\n\n${signature}\n\nPrefer no further outreach? Unsubscribe: ${unsubscribe}`;
  const html = `<!doctype html><html><body style="margin:0;background:#0c0d0f;color:#f4f2ed;font-family:Arial,sans-serif"><table role="presentation" width="100%"><tr><td style="padding:30px 16px"><table role="presentation" width="100%" style="max-width:600px;margin:auto;border:1px solid #333"><tr><td style="padding:24px 28px;border-bottom:1px solid #333"><img src="https://www.wanzami.tv/media/mark.png" alt="" width="28" style="vertical-align:middle;margin-right:10px"/><strong style="color:#f4f2ed;font-size:23px">WANZAMI</strong></td></tr><tr><td style="padding:28px;color:#f4f2ed;font-size:16px;line-height:1.75">${rendered.split(/\n\s*\n/).map(paragraph => `<p style="margin:0 0 20px">${escapeEmailHtml(paragraph).replace(/\n/g, "<br/>")}</p>`).join("")}<p style="margin-top:28px"><strong>Wanzami Filmmaker Partnerships</strong><br/><span style="color:#acaea9">African stories. Global stage.</span><br/><a href="https://www.wanzami.tv/creators" style="color:#fd7e14">Meet Wanzami</a></p></td></tr><tr><td style="padding:18px 28px;border-top:1px solid #333;color:#acaea9;font-size:12px;line-height:1.6">You’re receiving an introduction to Wanzami’s filmmaker team. Prefer no further outreach? <a style="color:#f4f2ed" href="${escapeEmailHtml(unsubscribe)}">Unsubscribe</a>.</td></tr></table></td></tr></table></body></html>`;
  return { subject: personaliseIntro(subject, name), text, html };
}
