/**
 * The HTML version of every email the site sends. Mail programs ignore stylesheets and many load no
 * pictures, so this is tables with inline styles and a text wordmark. Every value is escaped here.
 */

export interface EmailLine {
  label: string;
  value: string;
  /** Set for the total. */
  strong?: boolean;
}

export interface EmailContent {
  /** The line mail programs show beside the subject. */
  preheader: string;
  title: string;
  paragraphs: string[];
  /** A sign-in code, shown large. */
  code?: string;
  lines?: EmailLine[];
  button?: { label: string; url: string };
  /** Small print under the content. */
  notes?: string[];
  /** The site, linked in the footer. */
  siteUrl?: string | undefined;
}

const FOREST = '#445d4a';
const DEEP = '#2f4535';
const CREAM = '#fcf8ec';
const SAGE = '#eef0e1';
const MUTED = '#6b7a6e';
const FONT = "Poppins, 'Segoe UI', Helvetica, Arial, sans-serif";

const ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

const escape = (value: string) => value.replace(/[&<>"']/g, (c) => ENTITIES[c] ?? c);

/** Only web addresses become links. */
function webUrl(value: string | undefined): string | null {
  return value && /^https?:\/\//i.test(value) ? escape(value) : null;
}

const text = (content: string, size = 15, colour = DEEP, extra = '') =>
  `<p style="margin:0 0 14px;font-family:${FONT};font-size:${String(size)}px;line-height:1.6;color:${colour};${extra}">${escape(content)}</p>`;

export function emailHtml(content: EmailContent): string {
  const site = webUrl(content.siteUrl);
  const button = content.button ? webUrl(content.button.url) : null;
  const code = content.code
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 22px"><tr><td align="center" style="background:${SAGE};border-radius:14px;padding:22px 12px;font-family:'SF Mono',Consolas,Menlo,monospace;font-size:36px;font-weight:700;letter-spacing:10px;color:${DEEP}">${escape(content.code)}</td></tr></table>`
    : '';
  const lines = content.lines?.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 20px;border-top:1px solid ${SAGE}">${content.lines
        .map((line) => {
          const style = `padding:12px 0;border-bottom:1px solid ${SAGE};font-family:${FONT};font-size:${line.strong ? '17px;font-weight:700' : '14px'};color:${DEEP}`;
          return `<tr><td style="${style}">${escape(line.label)}</td><td align="right" style="${style};white-space:nowrap;padding-left:16px">${escape(line.value)}</td></tr>`;
        })
        .join('')}</table>`
    : '';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escape(content.title)}</title>
</head>
<body style="margin:0;padding:0;background:${CREAM}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escape(content.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CREAM}">
<tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border:1px solid #e3e6d6;border-radius:18px;overflow:hidden">
<tr><td align="center" style="background:${FOREST};padding:26px 24px;font-family:${FONT};font-size:22px;font-weight:600;letter-spacing:8px;color:${CREAM}">RADIKAL</td></tr>
<tr><td style="padding:32px 32px 18px">
<h1 style="margin:0 0 16px;font-family:${FONT};font-size:22px;line-height:1.3;font-weight:600;color:${DEEP}">${escape(content.title)}</h1>
${content.paragraphs.map((paragraph) => text(paragraph)).join('')}${code}${lines}${
    content.button && button
      ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:4px 0 22px"><tr><td style="background:${FOREST};border-radius:999px"><a href="${button}" style="display:inline-block;padding:13px 28px;font-family:${FONT};font-size:14px;font-weight:600;color:${CREAM};text-decoration:none">${escape(content.button.label)}</a></td></tr></table>`
      : ''
  }${(content.notes ?? []).map((note) => text(note, 13, MUTED)).join('')}
</td></tr>
<tr><td align="center" style="background:${SAGE};padding:18px 24px;font-family:${FONT};font-size:12px;line-height:1.6;color:${MUTED}">Rooting livelihoods, cultivating sovereignty.${site ? `<br><a href="${site}" style="color:${FOREST}">${site.replace(/^https?:\/\//i, '')}</a>` : ''}</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}
