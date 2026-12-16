export type DeviceIntent = "phone" | "computer" | "furniture" | null;

const ACCESSORY =
  /\b(cases?|covers?|skins?|stickers?|protectors?|tempered(\s*glass)?|screen\s*protectors?|films?|cables?|chargers?|adapters?|stands?|holders?|mounts?|brackets?|sleeves?|bags?|backpacks?|pouches?|wallets?|keyboards?|mouses?\b|mice\b|mousepads?|hubs?|webcams?|speakers?|headsets?|headphones?|earphones?|earbuds?|microphones?|\bmics?\b|docks?|coolers?|cooling\s*pads?|cooling\s*fans?|remotes?|straps?|grips?|tripods?|bumpers?|lenses?|power\s*banks?|car\s*mounts?|pop\s*sockets?|styluses?|usb\s*(sticks?|flash)|flash\s*drives?|enclosures?|caddies?|laptop\s*(table|desk|bed|tray|stand)|phone\s*(ring|grip|holder|mount|tripod)|sim\s*trays?)\b/i;

const PHONE_DEVICE =
  /\b(iphones?|smart\s*phones?|smartphones?|mobile\s*phones?|cell\s*phones?|cellphones?|android\s*phones?)\b/i;

const PHONE_MODEL =
  /\b(iphone\s?(\d+|se|air|pro|plus|max)|samsung\s+galaxy|galaxy\s+[asmz]?\d|redmi(\s+(note|[a-z]?\d))?|poco\s+[a-z]?\d|realme\s+\d|infinix\s+\w+|tecno\s+\w+|xiaomi(\s+\d)?|oppo\s+[a-z]?\d|vivo\s+[a-z]?\d|huawei\s+[a-z]?\d|honor\s+\d+|google\s+pixel|pixel\s+\d|oneplus\s+\d|nokia\s+\d|motorola|moto\s+g|nothing\s+phone)\b/i;

const LAPTOP_DEVICE = /\b(laptops?|notebooks?|ultrabooks?|chromebooks?|macbooks?)\b/i;

const DESKTOP_DEVICE = /\b(desktop\s*(pcs?|computers?)|gaming\s*pcs?|all[- ]in[- ]ones?|mini\s*pcs?|barebone\s*pcs?|tower\s*pcs?)\b/i;

const LAPTOP_SIGNAL =
  /\b((11\.6|12\.5|13\.3|14(\.0)?|15\.6|16(\.0)?|17\.3)\s*(inch|"|in)?|(4|8|16|32|64)\s*gb|intel|amd|ryzen|core\s*i[3579]|celeron|pentium|snapdragon|windows|chrome\s*os|macbooks?)\b/i;

const FURNITURE_PIECE =
  /\b(desks?|chairs?|tables?|cabinets?|shel(f|ves)|bookcases?|bookshelves?|sofas?|couches?|wardrobes?|dressers?|stools?|benches?|workstations?|ottomans?|nightstands?|sideboards?|cupboards?|drawers?|recliners?|loveseats?|sectionals?)\b/i;

const FURNITURE_ADDON =
  /\b(covers?|slipcovers?|protectors?|socks?|cushions?|pillows?|pads?|feet|foot|caps?|stoppers?|felts?|sleeves?|gloves?|coasters?|mats?|throws?)\b/i;

const FURNITURE_ASK =
  /\b(furniture|desks?|chairs?|tables?|cabinets?|bookshel(f|ves)|wardrobes?|workstations?|sofas?|couches?|dressers?|stools?)\b/i;

function wantsFurniture(query: string): boolean {
  if (FURNITURE_ADDON.test(query)) return false;
  return FURNITURE_ASK.test(query);
}

export function searchIntent(query: string, category: string): DeviceIntent {
  const q = query.toLowerCase().replace(/\biphone(?=\d)/g, "iphone ");
  const cat = category.trim().toLowerCase();
  if (ACCESSORY.test(q) || FURNITURE_ADDON.test(q) || /\b(?:desk|table)\s+(?:lamps?|lights?)\b/.test(q)) return null;
  if (cat === "phone" || cat.includes("cell phone") || /\b(?:galaxy\s+[asmz]\d+|pixel\s+\d+|redmi\s+(?:note\s+)?\d+)\b/.test(q) || /\b(phones?|smartphones?|iphones?)\b/.test(q)) return "phone";
  if (wantsFurniture(q)) return "furniture";
  if (cat === "computers" || cat.includes("computer") || cat.includes("tablet") || /\b(laptops?|notebooks?|macbooks?|ultrabooks?|chromebooks?|computers?|desktops?|mini\s*pcs?)\b/.test(q)) {
    return "computer";
  }
  return null;
}

export function departmentFromIntent(intent: DeviceIntent): string {
  if (intent === "phone") return "Cell Phones & Accessories";
  if (intent === "computer") return "Computers/Tablets & Networking";
  return "";
}

export function isDeviceAccessory(title: string): boolean {
  return ACCESSORY.test(title);
}

export function isRealPhone(title: string): boolean {
  const name = title.toLowerCase();
  if (ACCESSORY.test(name)) return false;
  if (PHONE_DEVICE.test(name) && /\b(\d{2,4}\s*gb|5g|dual\s*sim|unlocked)\b/.test(name)) return true;
  if (PHONE_MODEL.test(name)) return true;
  if (PHONE_DEVICE.test(name) && !ACCESSORY.test(name)) return true;
  return false;
}

export function isRealComputer(title: string): boolean {
  const name = title.toLowerCase();
  if (ACCESSORY.test(name)) return false;
  if (DESKTOP_DEVICE.test(name)) return true;
  if (!LAPTOP_DEVICE.test(name)) return false;
  if (/\bmacbooks?\b/.test(name)) return true;
  return LAPTOP_SIGNAL.test(name);
}

export function isRealFurniture(title: string): boolean {
  if (FURNITURE_ADDON.test(title)) return false;
  if (/\b(lamps?|lights?|bulbs?|chandeliers?)\b/i.test(title)) return false;
  return FURNITURE_PIECE.test(title);
}

/** Covers, cushions, and leg socks that mention a furniture word. */
export function isFurnitureAddonListing(title: string): boolean {
  if (!FURNITURE_ADDON.test(title)) return false;
  return /\b(office|furniture|chairs?|sofas?|couches?|desks?|tables?)\b/i.test(title);
}

export function matchesDevice(title: string, intent: DeviceIntent, priceKes: number): boolean {
  if (!intent) return true;
  if (intent === "phone") {
    if (priceKes < 4000) return false;
    return isRealPhone(title);
  }
  if (intent === "furniture") {
    if (priceKes < 2000) return false;
    return isRealFurniture(title);
  }
  if (priceKes < 10000) return false;
  return isRealComputer(title);
}

export function affiliateSearchExtras(intent: DeviceIntent): Record<string, string> {
  if (intent === "phone") return { category_ids: "509", min_sale_price: "45" };
  if (intent === "computer") return { category_ids: "7", min_sale_price: "80" };
  if (intent === "furniture") return { min_sale_price: "15" };
  return {};
}
