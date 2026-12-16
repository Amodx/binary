import { TypedNode } from "./Classes/TypedNode.js";
import { BinaryNumberTypes } from "../Constants/BinaryTypes.js";
import { BinaryObjectMarkers } from "./Constants/BinaryObjectMarkers.js";
import { TypedArrays } from "../Util/TypedArrays.js";
import { TypedArrayClassMap } from "../Util/TypedArrayMap.js";

/**Factories for `TypedNode`s, to force how a value is stored. */
export class TypedNodes {
  /**Stored as a JSON string and parsed back on read. */
  static json<T>(data: T) {
    return new TypedNode<T>(BinaryObjectMarkers.Json, data);
  }

  static object<T>(data: T) {
    return new TypedNode<T>(BinaryObjectMarkers.Object, data);
  }

  static array<T>(data: T) {
    if (!Array.isArray(data))
      throw new Error("Data for array must be an array.");
    return new TypedNode<T>(BinaryObjectMarkers.Array, data);
  }

  static int8(value: number) {
    return new TypedNode<number>(BinaryObjectMarkers.Int8, value);
  }

  static uint8(value: number) {
    return new TypedNode<number>(BinaryObjectMarkers.Uint8, value);
  }

  static int16(value: number) {
    return new TypedNode<number>(BinaryObjectMarkers.Int16, value);
  }

  static uint16(value: number) {
    return new TypedNode<number>(BinaryObjectMarkers.Uint16, value);
  }

  static uint32(value: number) {
    return new TypedNode<number>(BinaryObjectMarkers.Uint32, value);
  }

  static int32(value: number) {
    return new TypedNode<number>(BinaryObjectMarkers.Int32, value);
  }

  static float32(value: number) {
    return new TypedNode<number>(BinaryObjectMarkers.Float32, value);
  }

  static float64(value: number) {
    return new TypedNode<number>(BinaryObjectMarkers.Float64, value);
  }

  static bigInt(value: number | bigint) {
    return new TypedNode<number | bigint>(BinaryObjectMarkers.BigInt, value);
  }

  /**@deprecated misspelled, use `bigInt` */
  static bingInt(value: number | bigint) {
    return this.bigInt(value);
  }

  static bigUint(value: number | bigint) {
    return new TypedNode<number | bigint>(BinaryObjectMarkers.BigUint, value);
  }

  static boolean(value: boolean) {
    return new TypedNode<boolean>(BinaryObjectMarkers.Boolean, value);
  }

  static undefined() {
    return new TypedNode<undefined>(BinaryObjectMarkers.Undefined, undefined);
  }

  static null() {
    return new TypedNode<null>(BinaryObjectMarkers.Null, null);
  }

  static arrayBuffer(value: ArrayBuffer | SharedArrayBuffer) {
    return new TypedNode<ArrayBuffer>(
      BinaryObjectMarkers.ArrayBuffer,
      value as any
    );
  }

  static typedArray(
    type: BinaryNumberTypes,
    value: number[] | ArrayBufferView
  ) {
    return new TypedNode<TypedArrays>(
      BinaryObjectMarkers.TypedArray,
      (ArrayBuffer.isView(value)
        ? value
        : (TypedArrayClassMap[type] as any).from(value)) as TypedArrays,
      type
    );
  }

  static string(value: string) {
    return new TypedNode<string>(BinaryObjectMarkers.String, value);
  }
}
