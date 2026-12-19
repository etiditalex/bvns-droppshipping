import { SITE_URL, SOCIAL_LINKS } from "@/lib/site";

export type Deal = {
  id: number;
  name: string;
  image_url: string;
  shop_price: number;
  shop_original: number | null;
};
const esc = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const table = (cells: string) =>
  `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="table-layout:fixed;text-align:center"><tr>${cells}</tr></table>`;
const money = (p: Deal) => "KSh " + p.shop_price.toLocaleString("en-KE");
const url = (p: Deal) => SITE_URL + "/product/" + p.id;
const short = (s: string, n: number) =>
  s.length > n ? s.slice(0, n - 1).trim() + "…" : s;
const red = "#d52031";
const green = "#097a4c";
function badge(p: Deal) {
  const discount =
    p.shop_original && p.shop_original > p.shop_price
      ? Math.floor((100 * (p.shop_original - p.shop_price)) / p.shop_original)
      : 0;
  return discount ? discount + "% OFF" : "NEW";
}
export const HOT_DEALS_LIMIT = 10;
export function hotDeals(products: Deal[], token: string, subject?: string) {
  const items = products.slice(0, HOT_DEALS_LIMIT);
  const unsubscribe =
    SITE_URL + "/api/newsletter/unsubscribe?token=" + encodeURIComponent(token);
  const feature = items[items.length - 1];
  const social = SOCIAL_LINKS.map((l) => ({
    ...l,
    color: l.label === "Instagram" ? red : l.label === "Facebook" ? green : red,
  }));
  const links = social.length
    ? social
    : [
        { label: "Shop", href: SITE_URL, color: red },
        { label: "Shipping", href: SITE_URL + "/shipping", color: green },
        { label: "Contact", href: SITE_URL + "/contact", color: red },
      ];
  const cards = items.slice(0, -1).map((p) => {
    return `<td valign="top" style="padding:4px;overflow-wrap:anywhere"><a href="${url(p)}" style="color:#211f20;text-decoration:none;display:block">
<div style="text-align:left"><b style="display:inline-block;border-radius:0 0 22px;background:${green};color:white;padding:7px 12px;font-size:11px">${badge(p)}</b></div>
<img src="${esc(p.image_url)}" width="165" style="width:100%;max-width:165px;height:auto;display:block;margin:auto" alt="${esc(short(p.name, 32))}">
<div style="margin:12px 0 6px;font-weight:bold">${esc(short(p.name, 32))}</div><span style="color:${green};font-weight:bold;font-size:13px">${money(p)}</span></a></td>`;
  });
  const grid: string[] = [];
  for (let i = 0; i < cards.length; i += 3) {
    grid.push(table(cards.slice(i, i + 3).join("")));
  }
  const side = [
    ["Shop more", SITE_URL, items[2] || feature],
    ["Support", SITE_URL + "/contact", items[1] || feature],
  ] as const;
  const html = `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>@media(max-width:520px){.pad{padding:0 10px!important}td{font-size:12px!important}.tile{padding:25px 0!important}}</style></head>
<body style="margin:0;background:#f7f7f7;color:#211f20;font:15px/1.45 Arial,sans-serif">
<div style="display:none;max-height:0;overflow:hidden">${esc(short(items[0].name, 50))} · ${money(items[0])}</div>
<div style="max-width:640px;margin:auto;text-align:center;background:white">
<div style="background:${red};color:white;padding:20px;font-size:13px;letter-spacing:1px;font-weight:bold">BVNS &nbsp; / &nbsp; KENYA &nbsp; • &nbsp; NEW ARRIVALS</div>
<div class="pad" style="padding:0 36px">
<h1 style="color:${red};margin:32px 0 8px;font-size:32px">Hot Deals</h1>
<p style="color:#545454;font-size:14px;margin:0 0 28px">Fresh picks from BVNS, priced in KSh.<br>Tap a product to see all the details.</p>
${grid.join('<div style="height:24px"></div>')}
<div style="height:42px"></div>
${table(`<td width="61%" bgcolor="#f7f7f7" style="text-align:left;padding:14px"><a href="${url(feature)}" style="color:#211f20;text-decoration:none;font-weight:bold">${esc(short(feature.name, 36))}<br><span style="color:${green}">${money(feature)} &nbsp;·&nbsp; ${badge(feature)}</span>
<img width="290" src="${esc(feature.image_url)}" alt="" style="display:block;margin:12px auto;width:100%;max-width:290px;height:auto">
<span style="background:${red};display:inline-block;padding:10px 22px;color:white">Explore →</span></a></td><td width="2%"></td><td>${side.map(([name, href, p]) => `<div style="background:${green} url('${esc(encodeURI(p.image_url).replaceAll("'", "%27"))}') center/cover;margin:6px 0"><a class="tile" href="${href}" style="display:block;padding:68px 0;background-color:rgba(9,122,76,.94);text-decoration:none;color:white;font-weight:bold">${name}</a></div>`).join("")}</td>`)}
<h2 style="color:${green};margin:42px 0 10px">${social.length ? "Follow Us" : "Explore BVNS"}</h2>
<p style="font-size:14px;margin:0 0 26px">${social.length ? "Get new finds and shopping tips from BVNS." : "Browse the store or get help with delivery."}</p>
${table(links.map((l) => `<td style="padding:4px"><a class="tile" href="${esc(l.href)}" style="display:block;padding:34px 0;background:${l.color};color:white;font-weight:bold;text-decoration:none">${l.label} ↗</a></td>`).join(""))}
<div style="padding:30px 0;color:#545454;font-size:12px">You opted in to BVNS marketing emails.<br>Kenya &nbsp; | &nbsp; <a href="${unsubscribe}" style="color:#545454">Unsubscribe</a></div></div></div></body></html>`;
  return {
    subject: subject || "BVNS Hot Deals | New arrivals in Kenya",
    html,
    text: [
      "BVNS Hot Deals",
      ...items.map((p) => p.name + " — " + money(p) + " " + url(p)),
      ...links.map((l) => l.label + " " + l.href),
      "Unsubscribe: " + unsubscribe,
    ].join("\n\n"),
    headers: {
      "List-Unsubscribe": "<" + unsubscribe + ">",
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  };
}
