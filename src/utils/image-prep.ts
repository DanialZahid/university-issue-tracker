import { IMAGE_LIMITS } from '@/schemas/attachment';

export type CameraExif = {
  // Null when the format is not checked (only JPEG is read).
  hasCameraExif: boolean | null;
  cameraModel: string | null;
  takenAt: string | null;
};

// Tags read from EXIF. The GPS block is never opened.
const TAG = {
  make: 0x010f,
  model: 0x0110,
  exifIfd: 0x8769,
  takenAt: 0x9003,
  offset: 0x9011,
};

// Photos without their own time zone are read as campus time.
const CAMPUS_OFFSET = '+05:00';

// Camera and capture date from a JPEG. Read from the original file, because
// compression removes EXIF. Advisory only: EXIF is easy to edit or strip.
export async function readCameraExif(file: File): Promise<CameraExif> {
  const none = { cameraModel: null, takenAt: null };
  if (file.type !== 'image/jpeg') return { hasCameraExif: null, ...none };
  const view = new DataView(await file.slice(0, 128 * 1024).arrayBuffer());
  const tiff = findTiff(view);
  if (tiff === null) return { hasCameraExif: false, ...none };

  const little = view.getUint16(tiff) === 0x4949;
  const main = readIfd(view, tiff, view.getUint32(tiff + 4, little), little);
  const exifEntry = main.get(TAG.exifIfd);
  const exif =
    exifEntry === undefined
      ? new Map<number, number>()
      : readIfd(view, tiff, view.getUint32(exifEntry + 8, little), little);

  const text = (ifd: Map<number, number>, tag: number) => {
    const entry = ifd.get(tag);
    return entry === undefined ? '' : readText(view, tiff, entry, little);
  };
  const make = text(main, TAG.make);
  const model = text(main, TAG.model);
  const brand = make.split(' ')[0]?.toLowerCase() ?? '';
  // Many models already start with the brand ("Canon EOS 80D").
  const device =
    brand && model.toLowerCase().startsWith(brand)
      ? model
      : `${make} ${model}`.trim();

  return {
    hasCameraExif: main.has(TAG.make) || main.has(TAG.model),
    cameraModel: device.slice(0, 80) || null,
    takenAt: toIso(text(exif, TAG.takenAt), text(exif, TAG.offset)),
  };
}

// Start of the TIFF header inside the "Exif" APP1 segment.
function findTiff(view: DataView): number | null {
  if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) return null;
  let offset = 2;
  while (offset + 4 <= view.byteLength) {
    const marker = view.getUint16(offset);
    const length = view.getUint16(offset + 2);
    if (
      marker === 0xffe1 &&
      offset + 18 <= view.byteLength &&
      view.getUint32(offset + 4) === 0x45786966
    ) {
      return offset + 10;
    }
    if ((marker & 0xff00) !== 0xff00) return null;
    offset += 2 + length;
  }
  return null;
}

// Tag number to the position of its 12-byte entry.
function readIfd(
  view: DataView,
  tiff: number,
  start: number,
  little: boolean,
): Map<number, number> {
  const entries = new Map<number, number>();
  const ifd = tiff + start;
  if (ifd + 2 > view.byteLength) return entries;
  const count = view.getUint16(ifd, little);
  for (let i = 0; i < count; i++) {
    const entry = ifd + 2 + i * 12;
    if (entry + 12 > view.byteLength) break;
    entries.set(view.getUint16(entry, little), entry);
  }
  return entries;
}

function readText(
  view: DataView,
  tiff: number,
  entry: number,
  little: boolean,
): string {
  const length = view.getUint32(entry + 4, little);
  // Up to 4 bytes sit in the entry itself; longer text is stored elsewhere.
  const start =
    length <= 4 ? entry + 8 : tiff + view.getUint32(entry + 8, little);
  if (length > 200 || start + length > view.byteLength) return '';
  const bytes = new Uint8Array(view.buffer, start, length);
  return new TextDecoder().decode(bytes).split('\0')[0]?.trim() ?? '';
}

// EXIF dates look like "2026:12:26 14:05:09".
function toIso(value: string, offset: string): string | null {
  const match = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}:\d{2}:\d{2})$/.exec(value);
  if (!match) return null;
  const [, year, month, day, time] = match;
  const zone = /^[+-]\d{2}:\d{2}$/.test(offset) ? offset : CAMPUS_OFFSET;
  const date = new Date(`${year}-${month}-${day}T${time}${zone}`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export async function compressImage(
  file: File,
): Promise<{ blob: Blob; type: 'image/webp' | 'image/jpeg' }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(
    1,
    IMAGE_LIMITS.maxSide / Math.max(bitmap.width, bitmap.height),
  );
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is not available.');
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const toBlob = (type: string, quality: number) =>
    new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, type, quality),
    );
  const webp = await toBlob('image/webp', 0.82);
  if (webp && webp.type === 'image/webp')
    return { blob: webp, type: 'image/webp' };
  const jpeg = await toBlob('image/jpeg', 0.85);
  if (!jpeg) throw new Error('Could not compress the image.');
  return { blob: jpeg, type: 'image/jpeg' };
}

export async function sha256Hex(blob: Blob): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    await blob.arrayBuffer(),
  );
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
