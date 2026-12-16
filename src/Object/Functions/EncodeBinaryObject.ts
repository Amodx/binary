import {
  BinaryNumberTypes,
  MappedByteCounts,
} from "../../Constants/BinaryTypes.js";
import { ByteDataSet } from "../../Util/ByteDataSet.js";
import { TypedArrayClassMap } from "../../Util/TypedArrayMap.js";
import { TypedNode } from "../Classes/TypedNode.js";
import { BinaryObjectFormat } from "../Constants/BinaryObjectFormat.js";
import {
  BinaryObjectMarkers,
  markerToNumberType,
} from "../Constants/BinaryObjectMarkers.js";
import {
  LITTLE_ENDIAN,
  bigintMarker,
  isArrayBuffer,
  isBlob,
  numberMarker,
  typedArrayType,
} from "./ValueTypes.js";

const INITIAL_SIZE = 1024;
//don't keep very large scratch buffers alive between calls
const MAX_RETAINED_SIZE = 1024 * 1024 * 4;
const textEncoder = new TextEncoder();

/**Writes values in the current binary object format into a growable buffer. */
class Writer {
  buffer = new Uint8Array(INITIAL_SIZE);
  view = new DataView(this.buffer.buffer);
  size = 0;
  busy = false;

  ensure(bytes: number) {
    const needed = this.size + bytes;
    if (needed <= this.buffer.length) return;
    let length = this.buffer.length * 2;
    while (length < needed) length *= 2;
    const buffer = new Uint8Array(length);
    buffer.set(this.buffer.subarray(0, this.size));
    this.buffer = buffer;
    this.view = new DataView(buffer.buffer);
  }

  u8(value: number) {
    this.ensure(1);
    this.buffer[this.size++] = value;
  }

  /**Unsigned LEB128. */
  varuint(value: number) {
    this.ensure(8);
    while (value >= 0x80) {
      this.buffer[this.size++] = (value % 0x80) | 0x80;
      value = Math.floor(value / 0x80);
    }
    this.buffer[this.size++] = value;
  }

  number(type: BinaryNumberTypes, value: number | bigint) {
    const count = MappedByteCounts[type];
    this.ensure(count);
    if (
      (type == BinaryNumberTypes.BigInt || type == BinaryNumberTypes.BigUint) &&
      typeof value == "number"
    ) {
      value = BigInt(value);
    }
    ByteDataSet[type](this.view, this.size, value);
    this.size += count;
  }

  bytes(bytes: Uint8Array) {
    this.ensure(bytes.length);
    this.buffer.set(bytes, this.size);
    this.size += bytes.length;
  }

  /**varuint byte length then UTF-8. */
  string(string: string) {
    const length = string.length;
    let ascii = true;
    for (let i = 0; i < length; i++) {
      if (string.charCodeAt(i) > 127) {
        ascii = false;
        break;
      }
    }
    if (!ascii) {
      const bytes = textEncoder.encode(string);
      this.varuint(bytes.length);
      this.bytes(bytes);
      return;
    }
    //ASCII is the same in UTF-8, write the char codes directly
    this.varuint(length);
    this.ensure(length);
    const buffer = this.buffer;
    let size = this.size;
    for (let i = 0; i < length; i++) buffer[size++] = string.charCodeAt(i);
    this.size = size;
  }

  value(value: any) {
    if (value instanceof TypedNode) return this.node(value);
    switch (typeof value) {
      case "undefined":
        return this.u8(BinaryObjectMarkers.Undefined);
      case "boolean":
        this.u8(BinaryObjectMarkers.Boolean);
        return this.u8(value ? 1 : 0);
      case "number": {
        const marker = numberMarker(value);
        this.u8(marker);
        return this.number(markerToNumberType(marker)!, value);
      }
      case "bigint": {
        const marker = bigintMarker(value);
        this.u8(marker);
        return this.number(markerToNumberType(marker)!, value);
      }
      case "string":
        this.u8(BinaryObjectMarkers.String);
        return this.string(value);
      case "object":
        if (value === null) return this.u8(BinaryObjectMarkers.Null);
        if (Array.isArray(value)) return this.array(value);
        if (isArrayBuffer(value)) return this.arrayBuffer(value);
        if (ArrayBuffer.isView(value)) {
          const type = typedArrayType(value);
          if (type === undefined)
            throw new Error(
              `BinaryObject: unsupported view type ${value.constructor?.name}.`
            );
          return this.typedArray(type, value as any);
        }
        //blobs can't be written synchronously
        if (isBlob(value)) return this.u8(BinaryObjectMarkers.Undefined);
        return this.object(value);
    }
    throw new Error(`BinaryObject: unsupported type "${typeof value}".`);
  }

  object(object: Record<string, any>) {
    const keys = Object.keys(object).filter((key) => !isBlob(object[key]));
    this.u8(BinaryObjectMarkers.Object);
    this.varuint(keys.length);
    for (const key of keys) {
      this.string(key);
      this.value(object[key]);
    }
  }

  array(array: any[]) {
    this.u8(BinaryObjectMarkers.Array);
    this.varuint(array.length);
    for (let i = 0; i < array.length; i++) this.value(array[i]);
  }

  arrayBuffer(buffer: ArrayBuffer | SharedArrayBuffer) {
    const bytes = new Uint8Array(buffer);
    this.u8(BinaryObjectMarkers.ArrayBuffer);
    this.varuint(bytes.length);
    this.bytes(bytes);
  }

  typedArray(type: BinaryNumberTypes, array: ArrayLike<number | bigint>) {
    this.u8(BinaryObjectMarkers.TypedArray);
    this.u8(type);
    this.varuint(array.length);
    if (
      LITTLE_ENDIAN &&
      ArrayBuffer.isView(array) &&
      array instanceof TypedArrayClassMap[type]
    ) {
      //already little endian in memory, copy the bytes
      this.bytes(
        new Uint8Array(array.buffer, array.byteOffset, array.byteLength)
      );
      return;
    }
    for (let i = 0; i < array.length; i++) this.number(type, array[i]);
  }

  node(node: TypedNode<any>) {
    const marker = node.marker;
    const value = node.value;
    switch (marker) {
      case BinaryObjectMarkers.Object:
        return this.object(value);
      case BinaryObjectMarkers.Array:
        return this.array(value);
      case BinaryObjectMarkers.String:
        this.u8(marker);
        return this.string(value);
      case BinaryObjectMarkers.Json:
        this.u8(marker);
        return this.string(
          typeof value == "string" ? value : JSON.stringify(value)
        );
      case BinaryObjectMarkers.Boolean:
        this.u8(marker);
        return this.u8(value ? 1 : 0);
      case BinaryObjectMarkers.Null:
      case BinaryObjectMarkers.Undefined:
        return this.u8(marker);
      case BinaryObjectMarkers.ArrayBuffer:
        return this.arrayBuffer(value);
      case BinaryObjectMarkers.TypedArray:
        return this.typedArray(node.listType, value);
    }
    const numberType = markerToNumberType(marker);
    if (numberType === undefined)
      throw new Error(`BinaryObject: unknown typed node marker ${marker}.`);
    this.u8(marker);
    this.number(numberType, value);
  }

  encode(value: any): ArrayBuffer {
    this.size = 0;
    this.busy = true;
    try {
      this.bytes(new Uint8Array(BinaryObjectFormat.magic));
      this.u8(BinaryObjectFormat.version);
      this.value(value);
      return this.buffer.slice(0, this.size).buffer;
    } finally {
      this.busy = false;
      this.size = 0;
      if (this.buffer.length > MAX_RETAINED_SIZE) {
        this.buffer = new Uint8Array(INITIAL_SIZE);
        this.view = new DataView(this.buffer.buffer);
      }
    }
  }
}

const sharedWriter = new Writer();

/**Encode any supported value (or `TypedNode`) in the current format. */
export function encodeBinaryObject(value: any): ArrayBuffer {
  //a toJSON or getter could start another encode while one is running
  const writer = sharedWriter.busy ? new Writer() : sharedWriter;
  return writer.encode(value);
}
