// Encode chuỗi sang Shift_JIS (Node không có TextEncoder SJIS) – bảng ngược dựng từ TextDecoder('shift_jis').
// Ký tự không có trong SJIS → '?' (giống cách server ghi file SJIS).
let MAP: Map<string, number[]> | null = null;
function table() {
  if (MAP) return MAP;
  MAP = new Map();
  const dec = new TextDecoder('shift_jis');
  for (let b = 0xa1; b <= 0xdf; b++) MAP.set(dec.decode(Uint8Array.of(b)), [b]);
  for (let hi = 0x81; hi <= 0xfc; hi++) {
    if (hi >= 0xa0 && hi <= 0xdf) continue;
    for (let lo = 0x40; lo <= 0xfc; lo++) {
      if (lo === 0x7f) continue;
      const c = dec.decode(Uint8Array.of(hi, lo));
      if (c.length === 1 && c !== '\uFFFD' && !MAP.has(c)) MAP.set(c, [hi, lo]);
    }
  }
  return MAP;
}
export function toSjis(s: string): Buffer {
  const t = table(), out: number[] = [];
  for (const ch of s) {
    const cp = ch.codePointAt(0)!;
    if (cp < 0x80) out.push(cp);
    else out.push(...(t.get(ch) ?? [0x3f]));
  }
  return Buffer.from(out);
}
