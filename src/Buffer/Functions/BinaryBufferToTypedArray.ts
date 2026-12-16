import { BinaryBufferData, BinaryBufferFormat } from "../BinaryBuffer.types";

export default function BinaryBufferToTypedArray(buffer: BinaryBufferData) {
  if (buffer.format == BinaryBufferFormat.Uint16) {
    if (typeof buffer.buffer == "number") {
      const array = new Uint16Array(buffer.byteLength);
      array.fill(buffer.buffer);
      return array;
    }
    return new Uint16Array(buffer.buffer);
  }

  if (buffer.format == BinaryBufferFormat.Uint8) {
    if (typeof buffer.buffer == "number") {
      const array = new Uint8Array(buffer.byteLength);
      array.fill(buffer.buffer);
      return array;
    }
    return new Uint8Array(buffer.buffer);
  }

  if (buffer.format == BinaryBufferFormat.NibbleArray) {
    if (typeof buffer.buffer == "number") {
      const array = new Uint8Array(Math.ceil(buffer.byteLength / 2));
      //every byte holds 2 values
      const v = buffer.buffer & 0xf;
      array.fill((v << 4) | v);
      return array;
    }
    return new Uint8Array(buffer.buffer);
  }

  if (buffer.format == BinaryBufferFormat.HalfNibbleArray) {
    if (typeof buffer.buffer == "number") {
      const array = new Uint8Array(Math.ceil(buffer.byteLength / 4));
      //every byte holds 4 values
      const v = buffer.buffer & 0x3;
      array.fill(v | (v << 2) | (v << 4) | (v << 6));
      return array;
    }
    return new Uint8Array(buffer.buffer);
  }

  if (buffer.format == BinaryBufferFormat.BitArray) {
    if (typeof buffer.buffer == "number") {
      const array = new Uint8Array(Math.ceil(buffer.byteLength / 8));
      //every byte holds 8 values
      array.fill(buffer.buffer & 1 ? 0xff : 0);
      return array;
    }
    return new Uint8Array(buffer.buffer);
  }
}
