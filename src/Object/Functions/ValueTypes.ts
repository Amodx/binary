import { BinaryNumberTypes } from "../../Constants/BinaryTypes.js";
import { TypedArrayClassRecord } from "../../Util/TypedArrayMap.js";
import { BinaryObjectMarkers } from "../Constants/BinaryObjectMarkers.js";

/**Typed arrays share the host byte order with DataView little endian on these platforms. */
export const LITTLE_ENDIAN =
  new Uint8Array(new Uint16Array([1]).buffer)[0] === 1;

export function isArrayBuffer(
  value: any
): value is ArrayBuffer | SharedArrayBuffer {
  return (
    value instanceof ArrayBuffer ||
    (typeof SharedArrayBuffer !== "undefined" &&
      value instanceof SharedArrayBuffer)
  );
}

export function isBlob(value: any) {
  return typeof Blob !== "undefined" && value instanceof Blob;
}

/**The number type of a typed array, including subclasses such as Node's Buffer. */
export function typedArrayType(value: any): BinaryNumberTypes | undefined {
  let proto = value && value.constructor;
  while (proto) {
    const type = TypedArrayClassRecord.get(proto);
    if (type !== undefined) return type;
    proto = Object.getPrototypeOf(proto);
  }
  return undefined;
}

/**
 * The smallest marker that stores a plain JS number without losing anything.
 * Integers use the smallest int type, other numbers use Float32 if it is exact and Float64 if not.
 */
export function numberMarker(value: number): BinaryObjectMarkers {
  if (Number.isInteger(value) && !Object.is(value, -0)) {
    if (value >= 0) {
      if (value <= 0xff) return BinaryObjectMarkers.Uint8;
      if (value <= 0xffff) return BinaryObjectMarkers.Uint16;
      if (value <= 0xffffffff) return BinaryObjectMarkers.Uint32;
    } else {
      if (value >= -0x80) return BinaryObjectMarkers.Int8;
      if (value >= -0x8000) return BinaryObjectMarkers.Int16;
      if (value >= -0x80000000) return BinaryObjectMarkers.Int32;
    }
    return BinaryObjectMarkers.Float64;
  }
  if (Math.fround(value) === value) return BinaryObjectMarkers.Float32;
  return BinaryObjectMarkers.Float64;
}

const INT64_MIN = -(2n ** 63n);
const INT64_MAX = 2n ** 63n - 1n;
const UINT64_MAX = 2n ** 64n - 1n;

export function bigintMarker(value: bigint): BinaryObjectMarkers {
  if (value >= INT64_MIN && value <= INT64_MAX) return BinaryObjectMarkers.BigInt;
  if (value >= 0n && value <= UINT64_MAX) return BinaryObjectMarkers.BigUint;
  throw new RangeError("BinaryObject: bigint does not fit in 64 bits.");
}

/**Assign a decoded key without "__proto__" changing the object's prototype. */
export function setKey(object: any, key: string, value: any) {
  if (key === "__proto__") {
    Object.defineProperty(object, key, {
      value,
      enumerable: true,
      writable: true,
      configurable: true,
    });
    return;
  }
  object[key] = value;
}
