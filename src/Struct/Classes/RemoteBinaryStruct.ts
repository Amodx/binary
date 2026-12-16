import type { BinaryStructData } from "../Types/BinaryStructData.types.js";
import { BinaryStructBase } from "./BinaryStructBase.js";

export class RemoteBinaryStruct extends BinaryStructBase {
  constructor(public id: string) {
    super(id);
  }
  init(data: BinaryStructData) {
    this.structData = data;
    this.data = new DataView<any>(data.buffer);
    this.index = new DataView<any>(data.indexBuffer);
    this.indexMap = data.indexMap;
    this.structArrayIndexes = data.structArrayIndexes;
    this.structSize = data.structSize;
  }
}
