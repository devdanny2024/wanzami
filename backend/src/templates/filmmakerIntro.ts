import { randomInt } from "node:crypto";

export type IntroVariant = { id: string; label: string; subject: string; body: string };
export const introVariants: IntroVariant[] = [
  {
    "id": "intro-01",
    "label": "A quick introduction",
    "subject": "15 minutes to introduce Wanzami?",
    "body": "Hello {{name}},\n\nWe’re the team behind Wanzami, a streaming home for African films and series. We’d love to introduce the platform and learn a little about your work.\n\nWould you be open to a 15-minute conversation this week to explore whether there’s a fit? Reply with a day and time that work for you, and we’ll confirm."
  },
  {
    "id": "intro-02",
    "label": "Meet the platform",
    "subject": "Could we book a 15-minute conversation?",
    "body": "Hello {{name}},\n\nWanzami is built around African stories and the people who make them. We’re connecting with filmmakers and production teams to explore potential partnerships.\n\nCould we arrange a 15-minute conversation to introduce ourselves and hear about your team? Let us know a convenient day and time."
  },
  {
    "id": "intro-03",
    "label": "Meet the filmmakers",
    "subject": "A short conversation with Wanzami",
    "body": "Hello {{name}},\n\nWe’re getting in touch from Wanzami to connect with the teams bringing African stories to the screen.\n\nWould you have time for a 15-minute conversation this week? We’d like to hear about your work, introduce Wanzami and see whether a collaboration could make sense. What day and time would suit you?"
  },
  {
    "id": "intro-04",
    "label": "For production teams",
    "subject": "15 minutes with your production team?",
    "body": "Hello {{name}},\n\nWe’re reaching out from Wanzami, our African streaming platform, to introduce ourselves to your production team.\n\nWould you be available for a 15-minute conversation about your work and potential streaming opportunities? Reply with a time that suits you, and we’ll arrange it."
  },
  {
    "id": "intro-05",
    "label": "A shared audience",
    "subject": "Let’s make time for a quick introduction",
    "body": "Hello {{name}},\n\nAt Wanzami, we want viewers to discover African films that feel close to home and stories that take them somewhere new. We’d like to meet the people making those films.\n\nAre you open to a 15-minute conversation to get acquainted and explore a potential partnership? Let us know when you’re available."
  },
  {
    "id": "intro-06",
    "label": "Independent voices",
    "subject": "An invitation to a 15-minute conversation",
    "body": "Hello {{name}},\n\nWe’re the Wanzami team. We’re connecting with independent filmmakers and production companies to learn about their work and introduce our streaming platform.\n\nWould you be open to a 15-minute conversation this week? If so, reply with a convenient day and time, and we’ll confirm the details."
  },
  {
    "id": "intro-07",
    "label": "Your next conversation",
    "subject": "A 15-minute introduction for {{name}}",
    "body": "Hello {{name}},\n\nWe’d like to introduce Wanzami to your team and learn more about the stories you’re bringing to the screen.\n\nCould we schedule a 15-minute conversation to discuss your work and see whether there’s room to collaborate? What day and time would work best for you?"
  },
  {
    "id": "intro-08",
    "label": "A simple introduction",
    "subject": "Hello from Wanzami — time for a quick chat?",
    "body": "Hello {{name}},\n\nWe wanted to introduce Wanzami, an African streaming platform, and open a conversation with your team.\n\nWould you be available for a 15-minute conversation this week? We can share what we’re building, hear about your work and discuss whether there’s a fit. Reply with a time that works for you."
  },
  {
    "id": "intro-09",
    "label": "The people behind the film",
    "subject": "15 minutes to talk African cinema?",
    "body": "Hello {{name}},\n\nEvery film starts with people who have a story to tell. We’re reaching out from Wanzami to meet more of those storytellers and explore where our work might connect.\n\nWould you be open to a 15-minute conversation with our team? Let us know a convenient day and time, and we’ll arrange the introduction."
  },
  {
    "id": "intro-10",
    "label": "Open the conversation",
    "subject": "Could we arrange a 15-minute introduction?",
    "body": "Hello {{name}},\n\nWanzami is a home for African cinema, and we’d like to introduce ourselves to your team.\n\nCould we set up a 15-minute conversation to learn about your work and explore a potential partnership? If that sounds useful, reply with a day and time that suit you."
  }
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
  const text = `${rendered}\n\n${signature}\n\nPrefer no further introductions? Reply "unsubscribe" to opt out.`;
  const html = `<!doctype html><html><body style="margin:0;background:#0c0d0f;color:#f4f2ed;font-family:Arial,sans-serif"><table role="presentation" width="100%"><tr><td style="padding:30px 16px"><table role="presentation" width="100%" style="max-width:600px;margin:auto;border:1px solid #333"><tr><td style="padding:24px 28px;border-bottom:1px solid #333"><img src="https://www.wanzami.tv/media/mark.png" alt="" width="28" style="vertical-align:middle;margin-right:10px"/><strong style="color:#f4f2ed;font-size:23px">WANZAMI</strong></td></tr><tr><td style="padding:28px;color:#f4f2ed;font-size:16px;line-height:1.75">${rendered.split(/\n\s*\n/).map(paragraph => `<p style="margin:0 0 20px">${escapeEmailHtml(paragraph).replace(/\n/g, "<br/>")}</p>`).join("")}<p style="margin-top:28px"><strong>Wanzami Filmmaker Partnerships</strong><br/><span style="color:#acaea9">African stories. Global stage.</span><br/><a href="https://www.wanzami.tv/creators" style="color:#fd7e14">Meet Wanzami</a></p></td></tr><tr><td style="padding:18px 28px;border-top:1px solid #333;color:#acaea9;font-size:12px;line-height:1.6">You’re receiving an introduction to Wanzami’s filmmaker team. Prefer no further outreach? <a style="color:#f4f2ed" href="${escapeEmailHtml(unsubscribe)}">Unsubscribe</a>.</td></tr></table></td></tr></table></body></html>`;
  return { subject: personaliseIntro(subject, name), text, html };
}
