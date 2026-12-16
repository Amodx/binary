/**
 * Every binary object starts with a 4 byte header: the magic bytes "ABO" and a format version.
 */
export const BinaryObjectFormat = {
  /**The version `objectToBuffer` writes. */
  version: 1,
  magic: [0x41, 0x42, 0x4f] as const,
  headerSize: 4,
} as const;

/**Returns the format version of the binary object, or -1 if the bytes are not a binary object. */
export function getBinaryObjectVersion(bytes: Uint8Array): number {
  const [a, b, c] = BinaryObjectFormat.magic;
  if (
    bytes.length >= BinaryObjectFormat.headerSize &&
    bytes[0] === a &&
    bytes[1] === b &&
    bytes[2] === c
  ) {
    return bytes[3];
  }
  return -1;
}
