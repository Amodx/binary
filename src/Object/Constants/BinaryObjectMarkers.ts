import { BinaryNumberTypes } from "../../Constants/BinaryTypes.js";

/**
 * The type tag written before every value in a binary object (format version 1+).
 * Number tags are `NumberBase + BinaryNumberTypes` so they map to each other directly.
 */
export enum BinaryObjectMarkers {
  Undefined = 0,
  Null = 1,
  /**Followed by one byte, 1 = true and 0 = false. */
  Boolean = 2,
  /**Followed by a varuint entry count, then `count` × (key, value). Keys are varuint length + UTF-8. */
  Object = 3,
  /**Followed by a varuint element count, then `count` values. */
  Array = 4,
  /**Followed by a varuint byte length then UTF-8 bytes. */
  String = 5,
  /**Same as `String` but the text is JSON and is parsed on read. */
  Json = 6,
  /**Followed by a varuint byte length then the raw bytes. */
  ArrayBuffer = 7,
  /**Followed by one byte `BinaryNumberTypes`, a varuint element count, then the little endian elements. */
  TypedArray = 8,

  NumberBase = 16,
  Int8 = NumberBase + BinaryNumberTypes.Int8,
  Uint8 = NumberBase + BinaryNumberTypes.Uint8,
  Uint8Clamped = NumberBase + BinaryNumberTypes.Uint8Clamped,
  Int16 = NumberBase + BinaryNumberTypes.Int16,
  Uint16 = NumberBase + BinaryNumberTypes.Uint16,
  Float32 = NumberBase + BinaryNumberTypes.Float32,
  Int32 = NumberBase + BinaryNumberTypes.Int32,
  Uint32 = NumberBase + BinaryNumberTypes.Uint32,
  Float64 = NumberBase + BinaryNumberTypes.Float64,
  BigInt = NumberBase + BinaryNumberTypes.BigInt,
  BigUint = NumberBase + BinaryNumberTypes.BigUint,
}

export function markerToNumberType(
  marker: BinaryObjectMarkers
): BinaryNumberTypes | undefined {
  if (marker < BinaryObjectMarkers.Int8 || marker > BinaryObjectMarkers.BigUint)
    return undefined;
  return marker - BinaryObjectMarkers.NumberBase;
}

export function numberTypeToMarker(type: BinaryNumberTypes): BinaryObjectMarkers {
  return BinaryObjectMarkers.NumberBase + type;
}
