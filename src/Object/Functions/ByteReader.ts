import {
  BinaryNumberTypes,
  MappedByteCounts,
} from "../../Constants/BinaryTypes.js";
import { ByteDataGet } from "../../Util/ByteDataGet.js";
import { TypedArrayCreate } from "../../Util/TypedArrayCreate.js";
import type { TypedArrays } from "../../Util/TypedArrays.js";
import { TypedNode } from "../Classes/TypedNode.js";
import { BinaryObjectMarkers } from "../Constants/BinaryObjectMarkers.js";
import { LITTLE_ENDIAN } from "./ValueTypes.js";

export type DecodeOptions = {
  /**Return `TypedNode`s instead of plain values. */
  typedNodes: boolean;
  /**Back typed arrays and array buffers with `SharedArrayBuffer`. */
  sharedMemory: boolean;
};

const textDecoder = new TextDecoder();

/**Bounds checked reads over one binary object. */
export class ByteReader {
  bytes: Uint8Array;
  view: DataView;
  pos: number;
  end: number;

  constructor(
    buffer: ArrayBufferLike,
    byteOffset: number,
    byteLength: number,
    public options: DecodeOptions
  ) {
    this.bytes = new Uint8Array(buffer);
    this.view = new DataView(buffer);
    this.pos = byteOffset;
    this.end = byteLength ? byteOffset + byteLength : buffer.byteLength;
    if (this.end > buffer.byteLength)
      throw new RangeError("BinaryObject: range is outside of the buffer.");
  }

  need(bytes: number) {
    if (this.pos + bytes > this.end)
      throw new RangeError("BinaryObject: unexpected end of data.");
  }

  u8() {
    this.need(1);
    return this.bytes[this.pos++];
  }

  varuint() {
    let result = 0;
    let scale = 1;
    for (let i = 0; i < 8; i++) {
      const byte = this.u8();
      result += (byte & 0x7f) * scale;
      if (byte < 0x80) return result;
      scale *= 0x80;
    }
    throw new Error("BinaryObject: invalid varuint.");
  }

  number(type: BinaryNumberTypes): any {
    const count = MappedByteCounts[type];
    if (count === undefined)
      throw new Error(`BinaryObject: invalid number type ${type}.`);
    this.need(count);
    const value = ByteDataGet[type](this.view, this.pos);
    this.pos += count;
    return value;
  }

  utf8(length: number) {
    this.need(length);
    const start = this.pos;
    this.pos += length;
    const bytes = this.bytes;
    //short ASCII strings (keys etc.) are faster without TextDecoder
    if (length < 64) {
      let result = "";
      for (let i = start; i < start + length; i++) {
        const code = bytes[i];
        if (code > 127) return this._decodeUTF8(start, length);
        result += String.fromCharCode(code);
      }
      return result;
    }
    return this._decodeUTF8(start, length);
  }

  _decodeUTF8(start: number, length: number) {
    const bytes = this.bytes.subarray(start, start + length);
    //TextDecoder can't read views of shared memory
    return textDecoder.decode(
      typeof SharedArrayBuffer !== "undefined" &&
        bytes.buffer instanceof SharedArrayBuffer
        ? bytes.slice()
        : bytes
    );
  }

  arrayBuffer(length: number) {
    this.need(length);
    const buffer = this.options.sharedMemory
      ? new SharedArrayBuffer(length)
      : new ArrayBuffer(length);
    new Uint8Array(buffer).set(
      this.bytes.subarray(this.pos, this.pos + length)
    );
    this.pos += length;
    return buffer;
  }

  typedArray(type: BinaryNumberTypes, length: number): TypedArrays {
    const create = TypedArrayCreate[type];
    if (!create) throw new Error(`BinaryObject: invalid typed array type ${type}.`);
    const byteLength = length * MappedByteCounts[type];
    this.need(byteLength);
    const array = create(length, this.options.sharedMemory);
    if (LITTLE_ENDIAN) {
      new Uint8Array(array.buffer, array.byteOffset, array.byteLength).set(
        this.bytes.subarray(this.pos, this.pos + byteLength)
      );
      this.pos += byteLength;
    } else {
      for (let i = 0; i < length; i++) array[i] = this.number(type);
    }
    return array;
  }

  /**Wrap a decoded value as a typed node when decoding to typed nodes. */
  out(marker: BinaryObjectMarkers, value: any, listType = 0) {
    return this.options.typedNodes
      ? new TypedNode(marker, value, listType)
      : value;
  }
}
