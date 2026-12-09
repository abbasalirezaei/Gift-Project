import { BadRequestException } from '@nestjs/common';
import { cardFonts } from '@gift/shared';

const themes = ['TAZHIB', 'HAFT_RANG', 'GOL_MORGH', 'HELLO_BABY'];
const icons = ['', '✦', '♥', '❀', '☀', '★'];

function invalid(): never {
  throw new BadRequestException('تنظیمات طرح معتبر نیست.');
}

function readString(value: unknown, max: number) {
  if (typeof value !== 'string' || value.length > max) invalid();
  return value.trim();
}

function choice<T extends string>(value: unknown, options: readonly T[]): T {
  if (typeof value !== 'string' || !options.includes(value as T)) invalid();
  return value as T;
}

function boundedDimensions(width: number, height: number) {
  return width > 0 && width <= 4096 && height > 0 && height <= 4096;
}

function boundedJpeg(bytes: Buffer) {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes.subarray(-2).toString('hex') !== 'ffd9') return false;
  for (let start = 2; start + 4 < bytes.length;) {
    if (bytes[start] !== 0xff) return false;
    while (bytes[start] === 0xff) start++;
    const marker = bytes[start++];
    if (marker === 0xda || marker === 0xd9 || start + 2 > bytes.length) return false;
    const length = bytes.readUInt16BE(start);
    if (length < 2 || start + length > bytes.length) return false;
    const frame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
    if (frame) return length >= 8 && boundedDimensions(bytes.readUInt16BE(start + 5), bytes.readUInt16BE(start + 3));
    start += length;
  }
  return false;
}

function boundedWebp(bytes: Buffer) {
  if (bytes.length < 25 || bytes.toString('ascii', 0, 4) !== 'RIFF' ||
      bytes.toString('ascii', 8, 12) !== 'WEBP' || bytes.readUInt32LE(4) + 8 !== bytes.length) return false;
  const type = bytes.toString('ascii', 12, 16);
  const length = bytes.readUInt32LE(16);
  if (length > bytes.length - 20) return false;
  if (type === 'VP8X' && length >= 10) {
    return boundedDimensions(1 + bytes.readUIntLE(24, 3), 1 + bytes.readUIntLE(27, 3));
  }
  if (type === 'VP8L' && length >= 5 && bytes[20] === 0x2f) {
    const packed = bytes.readUInt32LE(21);
    return boundedDimensions(1 + (packed & 0x3fff), 1 + ((packed >>> 14) & 0x3fff));
  }
  if (type === 'VP8 ' && length >= 10 && bytes.subarray(23, 26).toString('hex') === '9d012a') {
    return boundedDimensions(bytes.readUInt16LE(26) & 0x3fff, bytes.readUInt16LE(28) & 0x3fff);
  }
  return false;
}

function readImage(value: unknown) {
  if (value === null) return null;
  if (typeof value !== 'string' || value.length > 87_410) invalid();
  const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) invalid();
  const bytes = Buffer.from(match[2], 'base64');
  if (bytes.length > 65_536 || bytes.toString('base64') !== match[2]) invalid();
  const format = match[1];
  const header = bytes.subarray(0, 8).toString('hex');
  if (format === 'png' && header === '89504e470d0a1a0a' && bytes.length >= 33 &&
      bytes.toString('ascii', 12, 16) === 'IHDR' &&
      boundedDimensions(bytes.readUInt32BE(16), bytes.readUInt32BE(20))) return value;
  if (format === 'jpeg' && boundedJpeg(bytes)) return value;
  if (format === 'webp' && boundedWebp(bytes)) return value;
  invalid();
}

export function readAppearance(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid();
  const input = value as Record<string, unknown>;
  const color = readString(input.color, 7);
  if (!/^#[\da-f]{6}$/i.test(color)) invalid();
  const size = input.size;
  if (typeof size !== 'number' || !Number.isInteger(size) || size < 16 || size > 48) invalid();
  return {
    background: choice(input.background, ['', ...themes]),
    ...(input.pattern === undefined ? {} : { pattern: choice(input.pattern, ['none', 'dots', 'lines'] as const) }),
    upload: readImage(input.upload),
    fit: choice(input.fit, ['cover', 'contain', 'fill'] as const),
    icon: choice(input.icon, icons),
    title: readString(input.title, 120),
    recipient: readString(input.recipient, 100),
    sender: readString(input.sender, 100),
    ...(input.dedication === undefined ? {} : { dedication: readString(input.dedication, 240) }),
    font: choice(input.font, Object.keys(cardFonts) as (keyof typeof cardFonts)[]),
    color,
    size,
    position: choice(input.position, ['top', 'center', 'bottom'] as const),
  };
}
