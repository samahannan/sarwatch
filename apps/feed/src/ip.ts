/** Expand an IPv6 address into its 8 hextets, or null when malformed. */
function hextets(address: string): number[] | null {
  const halves = address.split("::");
  if (halves.length > 2) return null;
  const parse = (part: string) => (part === "" ? [] : part.split(":").map((h) => parseInt(h, 16)));
  const head = parse(halves[0] ?? "");
  const tail = halves.length === 2 ? parse(halves[1] ?? "") : [];
  const fill = 8 - head.length - tail.length;
  if (halves.length === 2 ? fill < 1 : fill !== 0) return null;
  const all = [...head, ...Array<number>(halves.length === 2 ? fill : 0).fill(0), ...tail];
  return all.length === 8 && all.every((h) => Number.isInteger(h) && h >= 0 && h <= 0xffff)
    ? all
    : null;
}

/**
 * The key a client is limited by: IPv4 (and IPv4-mapped IPv6) as is, IPv6 by its /64 prefix, since
 * one host usually controls a whole /64 and could otherwise dodge per-IP limits by rotating addresses.
 */
export function limitKey(raw: string): string {
  const address = (raw.split("%")[0] ?? raw).trim().toLowerCase();
  if (!address.includes(":")) return address;
  if (address.startsWith("::ffff:") && address.includes(".")) return address.slice(7);
  const groups = hextets(address);
  if (!groups) return address;
  return `${groups
    .slice(0, 4)
    .map((h) => h.toString(16))
    .join(":")}::/64`;
}
