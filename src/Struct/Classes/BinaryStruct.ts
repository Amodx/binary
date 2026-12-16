import type {
  BinaryPropertySchema,
  BinaryPropertyNodes,
} from "../Types/BinaryStructSchema.types";
import type { BinaryStructData } from "../Types/BinaryStructData.types";
import { BinaryStructBase } from "./BinaryStructBase";
import { CreateIndex } from "../Functions/CreateIndex";

type PropertyManagerInitData = {
  indexBufferMode?: "normal" | "shared";
  numberOfIndexes?: number;
};

export class BinaryStruct extends BinaryStructBase {
  properties: BinaryPropertyNodes[] = [];


  constructor(public id: string) {
    super(id);
  }

  registerProperty(...PropertyData: BinaryPropertyNodes[]) {
    PropertyData.forEach((_) => this.properties.push(_));
  }
  init(initData?: PropertyManagerInitData): BinaryStructData {
    const shared = initData?.indexBufferMode == "shared";
    const data = CreateIndex(this.properties, initData?.numberOfIndexes, shared);
    //allocate a buffer that fits every index so the struct is usable right away.
    //A different buffer can still be passed in with setBuffer or setData.
    data.buffer = shared
      ? new SharedArrayBuffer(data.bufferSize)
      : new ArrayBuffer(data.bufferSize);
    this.structData = data;
    this.data = new DataView<any>(data.buffer);
    this.index = new DataView<any>(data.indexBuffer);
    this.indexMap = data.indexMap;
    this.structArrayIndexes = data.structArrayIndexes;
    this.structSize = data.structSize;
    return data;
  }
}
