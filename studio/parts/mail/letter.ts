/* An email as it's really sent. Mail programs are old: Gmail shows no SVG and knows no variables, Outlook on Windows knows no round
   corners and no flexbox. So a letter is made of tables, colors written out, ready-made pictures and Arial, and it says everything
   without its pictures too. What stands on the board is this same code */
export type Picture = { src: string; width: number; height: number; alt: string }
export type LetterText = { title: string; text: string; quote?: string; button: [words: string, route: string]; small?: string; /* The address under the button, for when the button doesn't work */ address?: string }
export type LetterParts = LetterText & { sender: string; sign: Picture; picture?: Picture; face?: Picture; button: [string, string]; buttonSize: number; buttonColor: string }

const FONT = "Arial, Helvetica, sans-serif", WIDTH = 600, SIDE = 40
export const PICTURE_WIDTH = WIDTH - 2 * SIDE

export type Values = (name: string) => string
/* The look's values as they are on this page now. A size that grows with the window is its largest in a letter: mail programs know no clamp */
const LARGEST = /^clamp\(.*,\s*([\d.]+)rem\)$/
export const valuesHere = (): Values => { const style = getComputedStyle(document.documentElement); return (name) => style.getPropertyValue("--" + name).trim().replace(LARGEST, (_, rem) => `${+rem * 16}px`) }
const px = (value: string) => Math.round(parseFloat(value))
const even = (n: number) => 2 * Math.round(n / 2)

const table = (rows: string, more = "", style = "") => `<table role="presentation" cellpadding="0" cellspacing="0" border="0" ${more} style="border-collapse:separate;border-spacing:0;${style}">${rows}</table>`
const row = (inner: string, top: number) => `<tr><td style="padding:${top}px 0 0">${inner}</td></tr>`
const words = (text: string, size: number, color: string, kind: string) => `<p class="${kind}" style="margin:0;font-family:${FONT};font-size:${size}px;line-height:${even(size * 1.5)}px;color:${color}">${text}</p>`

/* site: the app's address, in the letter that goes out. Without it the same letter stands on the board, and its button leads to a screen */
export function letter(l: LetterParts, value: Values, site = "") {
  const size = (name: string) => px(value("size-" + name)), ink = value("foreground"), quiet = value("muted-foreground"), radius = px(value("radius-row")), route = l.button[1], href = (site || "#/") + route
  const image = (p: Picture, style = "") => { const wide = p.width === PICTURE_WIDTH; return `<img src="${p.src}" width="${p.width}" height="${p.height}" alt="${p.alt}" border="0" style="display:block;border:0;width:${wide ? "100%" : p.width + "px"};max-width:${p.width}px;height:${wide ? "auto" : p.height + "px"};font:${size("small")}px/20px ${FONT};color:${quiet};${style}">` }
  const quote = l.quote && table(`<tr><td class="m-quote" bgcolor="${value("card")}" style="background-color:${value("card")};border-radius:${radius}px;padding:16px 20px">${table(`<tr>${l.face ? `<td width="52" valign="top" style="width:52px;vertical-align:top">${image(l.face, "border-radius:20px")}</td>` : ""}<td valign="top" style="vertical-align:top">${words(l.quote, size("text"), ink, "m-ink")}</td></tr>`, `width="100%"`)}</td></tr>`, `width="100%"`)
  const inner = [
    `<tr><td>${table(`<tr><td width="48" valign="middle" style="width:48px;vertical-align:middle">${image(l.sign)}</td><td class="m-ink" valign="middle" style="font-family:${FONT};font-size:${size("h4")}px;line-height:26px;font-weight:bold;color:${ink}">${l.sender}</td></tr>`)}</td></tr>`,
    l.picture && row(image(l.picture, `border-radius:${radius}px;background-color:${value("tint")}`), 24),
    row(`<h1 class="m-ink" style="margin:0;font-family:${FONT};font-size:${size("h2")}px;line-height:${even(size("h2") * 1.2)}px;font-weight:bold;color:${ink}">${l.title}</h1>`, 32),
    row(words(l.text, size("text"), ink, "m-ink"), 12),
    quote && row(quote, 20),
    row(button(l, value, href, !!site), 28),
    l.small && row(words(l.small, size("small"), quiet, "m-soft"), 24),
    l.address && row(words(`${l.address}<br><a class="m-link" href="${href}" style="color:${value("link")};text-decoration:underline">${(site || "https://example.com/").replace("https://", "")}${route}</a>`, size("small"), quiet, "m-soft"), 24),
  ]
  return table(`<tr><td class="m-card m-pad" bgcolor="${value("background")}" style="background-color:${value("background")};padding:32px ${SIDE}px 36px">${table(inner.filter(Boolean).join(""), `width="100%"`)}</td></tr>`, `width="100%"`, `max-width:${WIDTH}px`)
}

/* Outlook on Windows draws its own button from the part between the [if mso] marks */
function button(l: LetterParts, value: Values, href: string, sent: boolean) {
  const [label, route] = l.button, size = l.buttonSize, color = l.buttonColor, fill = value("primary"), corner = px(value("radius")), line = Math.max(20, even(size * 1.2)), height = Math.max(44, px(value("control")), line + 16), wide = Math.round(label.length * size * 0.553 + 56)
  const real = table(`<tr><td class="m-btn-bg" bgcolor="${fill}" align="center" style="background-color:${fill};border-radius:${corner}px"><a class="m-btn" href="${href}" ${sent ? `target="_blank"` : `data-go="${route}"`} style="display:inline-block;padding:${(height - line) / 2}px 26px;font-family:${FONT};font-size:${size}px;line-height:${line}px;font-weight:bold;color:${color};text-decoration:none;border-radius:${corner}px">${label}</a></td></tr>`)
  if (!sent) return real
  return `<!--[if mso]><v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${href}" style="height:${height}px;v-text-anchor:middle;width:${wide}px" arcsize="${Math.round((corner / height) * 100)}%" stroke="f" fillcolor="${fill}"><w:anchorlock/><center style="color:${color};font-family:Arial,sans-serif;font-size:${size}px;font-weight:bold">${label}</center></v:roundrect><![endif]--><!--[if !mso]><!-->${real}<!--<![endif]-->`
}

/* The whole file: what the mail program needs to know, the line shown in the inbox, and the colors for programs that can be dark */
export function letterFile(l: LetterParts, subject: string, lang: string, light: Values, dark: Values, site: string) {
  const night = [["m-card", "background-color", "background"], ["m-ink", "color", "foreground"], ["m-soft", "color", "muted-foreground"], ["m-link", "color", "link"], ["m-quote", "background-color", "card"], ["m-btn-bg", "background-color", "primary"], ["m-btn", "color", "primary-foreground"]].map(([kind, what, name]) => `.${kind} { ${what}: ${dark(name)} !important; }`).join(" ")
  return `<!doctype html>
<html lang="${lang}" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="x-apple-disable-message-reformatting"><meta name="format-detection" content="telephone=no,date=no,address=no,email=no,url=no"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">
<title>${subject}</title>
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
<style>
body { margin: 0; padding: 0; -webkit-text-size-adjust: 100%; }
@media (max-width: 480px) { .m-pad { padding: 24px 20px 28px !important; } .m-out { padding: 10px !important; } }
@media (prefers-color-scheme: dark) { .m-body { background-color: #0b0c0e !important; } ${night} }
</style>
</head>
<body class="m-body" style="margin:0;padding:0;background-color:#ececf0">
<div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all">${l.text}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ececf0" class="m-body" style="background-color:#ececf0"><tr><td class="m-out" align="center" style="padding:32px 16px">
<!--[if mso]><table role="presentation" width="${WIDTH}" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
${letter(l, light, site)}
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</body>
</html>
`
}
/* The same words without any design, for programs that show only text */
export const letterText = (l: LetterParts, site: string) => [l.title, l.text, l.quote && `“${l.quote}”`, `${l.button[0]}: ${site}${l.button[1]}`, l.small, l.sender].filter(Boolean).join("\n\n") + "\n"
