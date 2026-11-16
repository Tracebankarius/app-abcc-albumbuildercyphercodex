/**
 * Pure-JS post-passes that put the comment where real players look for it.
 * ffmpeg 7 writes a generic "comment" as ID3 TXXX:comment (MP3) and as DESCRIPTION (FLAC/OGG),
 * which most taggers and music-metadata do not treat as the Comment field.
 *  - MP3: replace TXXX:comment with a proper ID3v2.4 COMM frame.
 *  - FLAC/OGG: write COMMENT=<text> (and drop the DESCRIPTION copy ffmpeg made of the same text).
 */

const u32le = (n: number) => { const b = Buffer.alloc(4); b.writeUInt32LE(n >>> 0); return b; };

function readSyncsafe(b: Buffer, at: number) {
  return ((b[at] & 0x7f) << 21) | ((b[at + 1] & 0x7f) << 14) | ((b[at + 2] & 0x7f) << 7) | (b[at + 3] & 0x7f);
}
function syncsafe(n: number) {
  return Buffer.from([(n >>> 21) & 0x7f, (n >>> 14) & 0x7f, (n >>> 7) & 0x7f, n & 0x7f]);
}

/** MP3: rewrite the leading ID3v2.4 tag so the comment is a COMM frame. Returns null if the tag is not plain v2.4. */
export function fixId3Comment(mp3: Buffer, comment: string | null): Buffer | null {
  if (mp3.subarray(0, 3).toString("latin1") !== "ID3" || mp3[3] !== 4) return null;
  const flags = mp3[5];
  if (flags & 0xc0) return null; // unsynchronisation / extended header: leave alone
  const size = readSyncsafe(mp3, 6);
  const end = 10 + size;
  const frames: Buffer[] = [];
  let at = 10;
  while (at + 10 <= end) {
    const id = mp3.subarray(at, at + 4).toString("latin1");
    if (!/^[A-Z0-9]{4}$/.test(id)) break; // padding
    const frameSize = readSyncsafe(mp3, at + 4);
    const frame = mp3.subarray(at, at + 10 + frameSize);
    const data = frame.subarray(10);
    const isTxxxComment = id === "TXXX" && (() => {
      const enc = data[0];
      const rest = data.subarray(1);
      const desc = enc === 1 || enc === 2 ? rest.subarray(0, Math.max(0, rest.indexOf(Buffer.from([0, 0])))).toString(enc === 1 ? "utf16le" : "utf16le").replace(/^\ufeff/, "") : rest.subarray(0, Math.max(0, rest.indexOf(0))).toString(enc === 3 ? "utf8" : "latin1");
      return desc.toLowerCase() === "comment";
    })();
    if (!isTxxxComment && !(id === "COMM" && comment)) frames.push(frame);
    at += 10 + frameSize;
  }
  if (comment) {
    const data = Buffer.concat([Buffer.from([3]), Buffer.from("eng", "latin1"), Buffer.from([0]), Buffer.from(comment, "utf8")]);
    frames.push(Buffer.concat([Buffer.from("COMM", "latin1"), syncsafe(data.length), Buffer.from([0, 0]), data]));
  }
  const body = Buffer.concat(frames);
  const header = Buffer.concat([Buffer.from("ID3", "latin1"), Buffer.from([4, 0, flags & 0x10 ? 0 : 0]), syncsafe(body.length)]);
  return Buffer.concat([header, body, mp3.subarray(end + (flags & 0x10 ? 10 : 0))]);
}

type VorbisComment = { vendor: Buffer; entries: Buffer[] };

function parseVorbisComment(b: Buffer, at = 0): VorbisComment & { end: number } {
  const vendorLen = b.readUInt32LE(at);
  const vendor = b.subarray(at + 4, at + 4 + vendorLen);
  let p = at + 4 + vendorLen;
  const count = b.readUInt32LE(p);
  p += 4;
  const entries: Buffer[] = [];
  for (let i = 0; i < count; i++) {
    const len = b.readUInt32LE(p);
    entries.push(b.subarray(p + 4, p + 4 + len));
    p += 4 + len;
  }
  return { vendor, entries, end: p };
}

function serializeVorbisComment(c: VorbisComment) {
  return Buffer.concat([u32le(c.vendor.length), c.vendor, u32le(c.entries.length), ...c.entries.flatMap((e) => [u32le(e.length), e])]);
}

function fixEntries(entries: Buffer[], comment: string | null) {
  if (!comment) return entries;
  const key = (e: Buffer) => e.subarray(0, Math.max(0, e.indexOf(0x3d))).toString("latin1").toUpperCase();
  const value = (e: Buffer) => e.subarray(e.indexOf(0x3d) + 1).toString("utf8");
  const out = entries.filter((e) => !((key(e) === "DESCRIPTION" || key(e) === "COMMENT") && value(e) === comment));
  out.push(Buffer.from(`COMMENT=${comment}`, "utf8"));
  return out;
}

/** FLAC: rewrite the VORBIS_COMMENT metadata block. */
export function fixFlacComment(flac: Buffer, comment: string | null): Buffer | null {
  if (flac.subarray(0, 4).toString("latin1") !== "fLaC") return null;
  const parts: Buffer[] = [flac.subarray(0, 4)];
  let at = 4;
  let last = false;
  while (!last && at + 4 <= flac.length) {
    const header = flac[at];
    last = Boolean(header & 0x80);
    const type = header & 0x7f;
    const len = flac.readUIntBE(at + 1, 3);
    let body = flac.subarray(at + 4, at + 4 + len);
    if (type === 4) {
      const parsed = parseVorbisComment(body);
      body = serializeVorbisComment({ vendor: parsed.vendor, entries: fixEntries(parsed.entries, comment) });
      if (body.length > 0xffffff) return null;
    }
    const h = Buffer.alloc(4);
    h[0] = header;
    h.writeUIntBE(body.length, 1, 3);
    parts.push(h, body);
    at += 4 + len;
  }
  parts.push(flac.subarray(at));
  return Buffer.concat(parts);
}

// ---- Ogg ----
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let r = i << 24;
    for (let j = 0; j < 8; j++) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1;
    t[i] = r >>> 0;
  }
  return t;
})();
function oggCrc(page: Buffer) {
  let crc = 0;
  for (let i = 0; i < page.length; i++) crc = ((crc << 8) ^ CRC_TABLE[((crc >>> 24) ^ page[i]) & 0xff]) >>> 0;
  return crc >>> 0;
}

type OggPage = { headerType: number; granule: Buffer; serial: number; seq: number; segments: number[]; data: Buffer };

function parseOggPages(b: Buffer): OggPage[] | null {
  const pages: OggPage[] = [];
  let at = 0;
  while (at < b.length) {
    if (b.subarray(at, at + 4).toString("latin1") !== "OggS" || at + 27 > b.length) return null;
    const nseg = b[at + 26];
    const segments = Array.from(b.subarray(at + 27, at + 27 + nseg));
    const dataLen = segments.reduce((sum, s) => sum + s, 0);
    const dataStart = at + 27 + nseg;
    pages.push({ headerType: b[at + 5], granule: Buffer.from(b.subarray(at + 6, at + 14)), serial: b.readUInt32LE(at + 14), seq: b.readUInt32LE(at + 18), segments, data: b.subarray(dataStart, dataStart + dataLen) });
    at = dataStart + dataLen;
  }
  return pages;
}

function serializeOggPage(p: OggPage) {
  const header = Buffer.alloc(27);
  header.write("OggS", 0, "latin1");
  header[4] = 0;
  header[5] = p.headerType;
  p.granule.copy(header, 6);
  header.writeUInt32LE(p.serial, 14);
  header.writeUInt32LE(p.seq, 18);
  header[26] = p.segments.length;
  const page = Buffer.concat([header, Buffer.from(p.segments), p.data]);
  page.writeUInt32LE(oggCrc(page), 22);
  return page;
}

function packetToPages(packet: Buffer, serial: number, granuleEnd: Buffer): OggPage[] {
  const lacing: number[] = [];
  let remaining = packet.length;
  while (remaining >= 255) { lacing.push(255); remaining -= 255; }
  lacing.push(remaining);
  const pages: OggPage[] = [];
  let offset = 0;
  for (let i = 0; i < lacing.length; i += 255) {
    const segments = lacing.slice(i, i + 255);
    const len = segments.reduce((s, v) => s + v, 0);
    const isLast = i + 255 >= lacing.length;
    pages.push({ headerType: i === 0 ? 0 : 1, granule: isLast ? granuleEnd : Buffer.alloc(8, 0xff), serial, seq: 0, segments, data: packet.subarray(offset, offset + len) });
    offset += len;
  }
  return pages;
}

/** OGG (Vorbis or Opus, single logical stream): rewrite the comment header packet and re-page the headers. */
export function fixOggComment(ogg: Buffer, comment: string | null): Buffer | null {
  if (!comment) return ogg;
  const pages = parseOggPages(ogg);
  if (!pages?.length || new Set(pages.map((p) => p.serial)).size !== 1) return null;
  const first = pages[0].data;
  const codec = first.subarray(1, 7).toString("latin1") === "vorbis" ? "vorbis" : first.subarray(0, 8).toString("latin1") === "OpusHead" ? "opus" : null;
  if (!codec) return null;
  const headerCount = codec === "vorbis" ? 3 : 2;
  const packets: Buffer[] = [];
  let current: Buffer[] = [];
  let pageIndex = 0;
  for (; pageIndex < pages.length && packets.length < headerCount; pageIndex++) {
    let offset = 0;
    for (const seg of pages[pageIndex].segments) {
      current.push(pages[pageIndex].data.subarray(offset, offset + seg));
      offset += seg;
      if (seg < 255) { packets.push(Buffer.concat(current)); current = []; }
    }
    if (packets.length >= headerCount && (current.length || packets.length > headerCount)) return null; // audio shares a header page
  }
  if (packets.length !== headerCount) return null;
  const commentPacket = packets[1];
  const prefix = codec === "vorbis" ? 7 : 8;
  const parsed = parseVorbisComment(commentPacket, prefix);
  const rebuilt = Buffer.concat([commentPacket.subarray(0, prefix), serializeVorbisComment({ vendor: parsed.vendor, entries: fixEntries(parsed.entries, comment) }), codec === "vorbis" ? Buffer.from([1]) : commentPacket.subarray(parsed.end)]);
  const serial = pages[0].serial;
  const zero = Buffer.alloc(8, 0);
  const headerPages: OggPage[] = [pages[0], ...packetToPages(rebuilt, serial, zero), ...packets.slice(2).flatMap((p) => packetToPages(p, serial, zero))];
  const all = [...headerPages, ...pages.slice(pageIndex)];
  return Buffer.concat(all.map((p, i) => serializeOggPage({ ...p, seq: i })));
}
