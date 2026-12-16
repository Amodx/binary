import { ByteDataGet } from "./ByteDataGet.js";
import { BinaryNumberTypes, MappedByteCounts } from "../Constants/BinaryTypes.js";
import { ByteDataSet } from "../Util/ByteDataSet.js";

export class BinaryUtil {
  static setTypedNumber(
    data: DataView,
    index: number,
    numberType: BinaryNumberTypes,
    value: number
  ) {
    return ByteDataSet[numberType](data, index, value);
  }
  static getTypedNumber(
    data: DataView,
    index: number,
    numberType: BinaryNumberTypes
  ) {
    return ByteDataGet[numberType](data, index);
  }
  /** The number of bits needed to store every whole number from min to max (always at least 1). */
  static calculateBitsNeeded(min: number, max: number) {
    const values = max - min + 1;
    let bits = 1;
    while (2 ** bits < values) bits++;
    return bits;
  }

  static getTypedSize(type: BinaryNumberTypes) {
    return MappedByteCounts[type];
  }

  static getBitValue(data: number, bitIndex: number, bitSize: number) {
    const mask = 2 ** bitSize - 1;
    return ((mask << bitIndex) & data) >>> bitIndex;
  }
  static setBitValue(
    data: number,
    bitIndex: number,
    value: number,
    bitSize: number
  ) {
    const mask = 2 ** bitSize - 1;
    return (data & ~(mask << bitIndex)) | ((value & mask) << bitIndex);
  }

}
