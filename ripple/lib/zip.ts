export type ZipEntry = { name: string; content: string };
const encoder = new TextEncoder();

const crcTable = Array.from({ length: 256 }, (_, value) => {
  let crc = value;
  for (let i = 0; i < 8; i++) crc = (crc & 1) ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
  return crc >>> 0;
});

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/** Small, standard ZIP (stored entries, UTF-8 names); no network or runtime dependency. */
export function createZip(entries: ZipEntry[]): Uint8Array<ArrayBuffer> {
  if (!entries.length || entries.length > 100) throw new Error("Invalid export file count.");
  const names = new Set<string>();
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const entry of entries) {
    if (!entry.name || /[\/\\\x00-\x1f]/.test(entry.name) || names.has(entry.name.toLowerCase())) throw new Error("Export filenames must be unique and contain no paths.");
    names.add(entry.name.toLowerCase());
    const name = encoder.encode(entry.name);
    const data = encoder.encode(entry.content);
    if (name.length > 65535 || data.length > 2_000_000) throw new Error("Export entry is too large.");
    const crc = crc32(data);
    const local = new Uint8Array(30 + name.length);
    const view = new DataView(local.buffer);
    view.setUint32(0, 0x04034b50, true); view.setUint16(4, 20, true); view.setUint16(6, 0x0800, true);
    view.setUint16(12, 0x21, true); // 1980-01-01; content is not assigned a misleading source timestamp.
    view.setUint32(14, crc, true); view.setUint32(18, data.length, true); view.setUint32(22, data.length, true); view.setUint16(26, name.length, true); local.set(name, 30);
    const directory = new Uint8Array(46 + name.length);
    const dir = new DataView(directory.buffer);
    dir.setUint32(0, 0x02014b50, true); dir.setUint16(4, 20, true); dir.setUint16(6, 20, true); dir.setUint16(8, 0x0800, true); dir.setUint16(14, 0x21, true);
    dir.setUint32(16, crc, true); dir.setUint32(20, data.length, true); dir.setUint32(24, data.length, true); dir.setUint16(28, name.length, true); dir.setUint32(42, offset, true); directory.set(name, 46);
    chunks.push(local, data); central.push(directory); offset += local.length + data.length;
  }
  const size = central.reduce((sum, block) => sum + block.length, 0);
  const end = new Uint8Array(22); const endView = new DataView(end.buffer);
  endView.setUint32(0, 0x06054b50, true); endView.setUint16(8, entries.length, true); endView.setUint16(10, entries.length, true); endView.setUint32(12, size, true); endView.setUint32(16, offset, true);
  const output = new Uint8Array(offset + size + end.length); let position = 0;
  for (const chunk of [...chunks, ...central, end]) { output.set(chunk, position); position += chunk.length; }
  return output;
}
