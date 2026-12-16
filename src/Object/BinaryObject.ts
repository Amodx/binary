import { TypedNodes } from "./TypedNodes.js";
import { TypedNode } from "./Classes/TypedNode.js";
import {
  BinaryObjectFormat,
  getBinaryObjectVersion,
} from "./Constants/BinaryObjectFormat.js";
import { ByteReader } from "./Functions/ByteReader.js";
import { decodeValue } from "./Functions/DecodeBinaryObject.js";
import { encodeBinaryObject } from "./Functions/EncodeBinaryObject.js";
import { objectToTypedNodes } from "./Functions/ObjectToTypedNodes.js";

let useSharedMemory = false;

function decode(
  buffer: ArrayBufferLike,
  byteOffset: number,
  byteLength: number,
  typedNodes: boolean
) {
  const reader = new ByteReader(buffer, byteOffset, byteLength, {
    typedNodes,
    sharedMemory: useSharedMemory,
  });
  const version = getBinaryObjectVersion(
    reader.bytes.subarray(reader.pos, reader.end)
  );
  if (version === BinaryObjectFormat.version) {
    reader.pos += BinaryObjectFormat.headerSize;
    return decodeValue(reader);
  }
  if (version > BinaryObjectFormat.version) {
    throw new Error(
      `BinaryObject: data is format version ${version} but this build of @amodx/binary only reads up to version ${BinaryObjectFormat.version}.`
    );
  }
  throw new Error("BinaryObject: data is not a binary object.");
}

/**
 * Encode objects (with typed arrays, buffers, bigints, etc.) into a compact versioned binary
 * format and back. See the README for the layout.
 */
export class BinaryObject {
  static nodes = TypedNodes;
  /**The format version `objectToBuffer` writes. */
  static readonly version = BinaryObjectFormat.version;

  /**Back decoded typed arrays and array buffers with `SharedArrayBuffer`. */
  static setUseSharedMemory(shared: boolean) {
    useSharedMemory = shared;
  }

  /**The format version of a binary object, -1 if it is not a binary object. */
  static getVersion(
    buffer: ArrayBufferLike | ArrayBufferView,
    byteOffset = 0,
    byteLength = 0
  ): number {
    const bytes = ArrayBuffer.isView(buffer)
      ? new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength)
      : new Uint8Array(buffer);
    return getBinaryObjectVersion(
      bytes.subarray(byteOffset, byteLength ? byteOffset + byteLength : undefined)
    );
  }

  /**
   * Decode a binary object.
   * A `byteLength` of 0 reads to the end of the buffer.
   */
  static bufferToObject<T>(
    buffer: ArrayBufferLike,
    byteOffSet: number = 0,
    byteLength: number = 0
  ): T {
    return decode(buffer, byteOffSet, byteLength, false);
  }

  static bufferToTypedNodes<T>(
    buffer: ArrayBufferLike,
    byteOffSet: number = 0,
    byteLength: number = 0
  ): TypedNode<T> {
    return decode(buffer, byteOffSet, byteLength, true);
  }

  static objectToBuffer(obj: any): ArrayBuffer {
    return encodeBinaryObject(obj);
  }

  static objectToTypedNodes(object: any) {
    return objectToTypedNodes(object);
  }

  static typedNodeToBuffer(data: TypedNode<any>): ArrayBuffer {
    return encodeBinaryObject(data);
  }
}
