// Robôs de plataforma abrindo a oferta: revisão de anúncio do Meta, crawler do
// TikTok/ByteDance e crawler do Google. Eles clicam no botão de compra e geravam
// PageView/InitiateCheckout falsos no pixel e no dash (ex.: 2026-12-07, 7 de 13
// checkouts do Meta vieram da rede do Facebook; Googlebot gerava ViewContent
// no TikTok). Detecção por IP (Facebook AS32934, Googlebot) e por user agent.

const META_IPV4_CIDRS = [
  "31.13.24.0/21",
  "31.13.64.0/18",
  "45.64.40.0/22",
  "57.141.0.0/16",
  "57.144.0.0/14",
  "66.220.144.0/20",
  "69.63.176.0/20",
  "69.171.224.0/19",
  "74.119.76.0/22",
  "102.132.96.0/20",
  "103.4.96.0/22",
  "129.134.0.0/16",
  "147.75.208.0/20",
  "157.240.0.0/16",
  "163.70.128.0/17",
  "173.252.64.0/18",
  "179.60.192.0/22",
  "185.60.216.0/22",
  "185.89.216.0/22",
  "199.201.64.0/22",
  "204.15.20.0/22",
];

// Prefixos IPv6 do Facebook (2a03:2880::/32 e 2620:0:1c00::/40)
const META_IPV6_PREFIXES = ["2a03:2880:", "2620:0:1c"];

// Googlebot / crawlers do Google (66.249.64.0/19)
const GOOGLE_BOT_IPV4_CIDRS = ["66.249.64.0/19"];

const BOT_UA_RE = new RegExp([
  // Meta
  "facebookexternalhit", "facebookcatalog", "meta-externalagent", "meta-externalfetcher", "facebookbot",
  // TikTok / ByteDance
  "bytespider", "tiktokspider", "tiktokbot", "toutiaospider",
  // NUNCA "bytedance": o navegador do app TikTok (usuário real) manda "BytedanceWebview"
  // Google
  "googlebot", "adsbot-google", "mediapartners-google", "google-inspectiontool", "googleother",
  "google-read-aloud", "storebot-google", "apis-google",
].join("|"), "i");

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  let n = 0;
  for (const p of parts) {
    const v = Number(p);
    if (!Number.isInteger(v) || v < 0 || v > 255) return null;
    n = n * 256 + v;
  }
  return n;
}

const toRange = (cidr: string) => {
  const [base, bits] = cidr.split("/");
  const size = 2 ** (32 - Number(bits));
  const start = ipv4ToInt(base)!;
  return [start, start + size - 1] as const;
};
const RANGES = META_IPV4_CIDRS.map(toRange);
const GOOGLE_RANGES = GOOGLE_BOT_IPV4_CIDRS.map(toRange);

function inRanges(ip: string, ranges: ReadonlyArray<readonly [number, number]>): boolean {
  const n = ipv4ToInt(ip);
  return n !== null && ranges.some(([a, b]) => n >= a && n <= b);
}

export function isMetaIp(ip: string | null | undefined): boolean {
  if (!ip) return false;
  const clean = ip.trim().toLowerCase().replace(/^::ffff:/, "");
  if (clean.includes(":")) return META_IPV6_PREFIXES.some((p) => clean.startsWith(p));
  return inRanges(clean, RANGES);
}

function isGoogleBotIp(ip: string | null | undefined): boolean {
  if (!ip) return false;
  const clean = ip.trim().replace(/^::ffff:/, "");
  if (clean.toLowerCase().startsWith("2001:4860:4801:")) return true; // Googlebot IPv6
  return inRanges(clean, GOOGLE_RANGES);
}

/** Robô de plataforma (Meta, TikTok/ByteDance, Google): não dispara pixel nem conta no dash. */
export function isBot(ip: string | null | undefined, userAgent?: string | null): boolean {
  return isMetaIp(ip) || isGoogleBotIp(ip) || (!!userAgent && BOT_UA_RE.test(userAgent));
}
