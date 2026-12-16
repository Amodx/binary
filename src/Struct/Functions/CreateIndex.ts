import type {
  BinaryBooleanProperty,
  BinaryNumberProperty,
  BinaryTypedNumberProperty,
  BinaryPropertySchema,
  BinaryTypedNumberArrayProperty,
  BinaryHeaderProperty,
  BinaryBitArrayProperty,
  BinaryTypedVector2Property,
  BinaryTypedVector3Property,
  BinaryTypedVector4Property,
  BinaryPropertyNodes,
} from "../Types/BinaryStructSchema.types";
import { BinaryUtil } from "../../Util/BinaryUtil.js";
import { BinaryNumberTypes, ByteCounts } from "../../Constants/BinaryTypes";
import { StructPropertyTypes } from "../Constants/StructPropertyTypes";
import { BinaryStructData } from "../Types";
import { SetIndexData } from "./GetIndexData";
const PropertyIndexSize = ByteCounts.Uint32 * 2 + ByteCounts.Uint8 * 3;

export function CreateIndex(
  schemaNodes: BinaryPropertyNodes[],
  structArrayIndexes = 1,
  shared = false
) {
  const schema: BinaryPropertySchema = new Map();
  for (const node of schemaNodes) {
    schema.set(node.id, node);
  }
  const propertyDefaults: Record<string, any> = {};
  /*
[Process properties]
*/
  const headers: Map<BinaryNumberTypes, BinaryHeaderProperty[]> = new Map();
  const booleans: BinaryBooleanProperty[] = [];
  const numbers: BinaryNumberProperty[][] = [];
  const typedNumbers: Map<BinaryNumberTypes, BinaryTypedNumberProperty[]> =
    new Map();
  const typedNumbersArrays: Map<
    BinaryNumberTypes,
    BinaryTypedNumberArrayProperty[]
  > = new Map();
  const vector2s: Map<BinaryNumberTypes, BinaryTypedVector2Property[]> =
    new Map();
  const vector3s: Map<BinaryNumberTypes, BinaryTypedVector3Property[]> =
    new Map();
  const vector4s: Map<BinaryNumberTypes, BinaryTypedVector4Property[]> =
    new Map();
  const bitArrays: BinaryBitArrayProperty[] = [];
  schema.forEach((property) => {
    if (property.default !== undefined)
      propertyDefaults[property.id] = property.default;
    if (property.type == "header") {
      let properties = headers.get(property.numberType);
      if (!properties) {
        properties = [];
        headers.set(property.numberType, properties);
      }
      properties.push(property);
    }
    if (property.type == "boolean") {
      booleans.push(property);
    }
    if (property.type == "number") {
      const [min, max] = (property as BinaryNumberProperty).range;
      if (min < 0)
        throw new Error(
          `Binary struct property "${property.id}": ranged numbers are stored unsigned so the range must start at 0 or more. Use a typed-number for signed values.`
        );
      const bitSize = BinaryUtil.calculateBitsNeeded(0, max);
      if (bitSize <= 8) {
        //packed into bits next to the booleans
        numbers[bitSize] ??= [];
        numbers[bitSize].push(property);
      } else {
        //too big to pack into a byte so store it as a typed number
        const numberType =
          bitSize <= 16 ? BinaryNumberTypes.Uint16 : BinaryNumberTypes.Uint32;
        if (bitSize > 32)
          throw new Error(
            `Binary struct property "${property.id}": range is too large. Use a typed-number instead.`
          );
        let properties = typedNumbers.get(numberType);
        if (!properties) {
          properties = [];
          typedNumbers.set(numberType, properties);
        }
        properties.push({ id: property.id, type: "typed-number", numberType });
      }
    }
    if (property.type == "typed-number") {
      let properties = typedNumbers.get(property.numberType);
      if (!properties) {
        properties = [];
        typedNumbers.set(property.numberType, properties);
      }
      properties.push(property);
    }
    if (property.type == "typed-number-array") {
      let arrayproperties = typedNumbersArrays.get(property.numberType);
      if (!arrayproperties) {
        arrayproperties = [];
        typedNumbersArrays.set(property.numberType, arrayproperties);
      }
      arrayproperties.push(property);
    }
    if (property.type == "vector-2") {
      let vectorProperties = vector2s.get(property.numberType);
      if (!vectorProperties) {
        vectorProperties = [];
        vector2s.set(property.numberType, vectorProperties);
      }
      vectorProperties.push(property);
    }
    if (property.type == "vector-3") {
      let vectorProperties = vector3s.get(property.numberType);
      if (!vectorProperties) {
        vectorProperties = [];
        vector3s.set(property.numberType, vectorProperties);
      }
      vectorProperties.push(property);
    }
    if (property.type == "vector-4") {
      let vectorProperties = vector4s.get(property.numberType);
      if (!vectorProperties) {
        vectorProperties = [];
        vector4s.set(property.numberType, vectorProperties);
      }
      vectorProperties.push(property);
    }
    if (property.type == "bit-array") {
      bitArrays.push(property);
    }
  });

  /*
[Build Index]
*/
  const indexSize = schema.size * PropertyIndexSize;
  let indexBuffer: ArrayBuffer | SharedArrayBuffer = new ArrayBuffer(indexSize);
  if (shared) {
    indexBuffer = new SharedArrayBuffer(indexSize);
  }
  const indexMap: Record<string, number> = {};
  const index = new DataView(indexBuffer);

  let indexBufferIndex = 0;

  let structSize = 0;
  let bitIndex = 0;
  let bitSize = 1;
  /*
[Headers]
*/
  headers.forEach((structProperties, type) => {
    const byteSize = BinaryUtil.getTypedSize(type);
    for (let i = 0; i < structProperties.length; i++) {
      const headerProperties = structProperties[i];
      indexMap[headerProperties.id] = indexBufferIndex;
      indexBufferIndex = SetIndexData(
        index,
        indexBufferIndex,
        structSize,
        0,
        headerProperties.numberType,
        0,
        StructPropertyTypes.TypedNumber
      );
      structSize += byteSize;
    }
  });

  /*
[Booleans]
*/
  bitSize = 1;
  for (let i = 0; i < booleans.length; i++) {
    const booleanProperty = booleans[i];
    indexMap[booleanProperty.id] = indexBufferIndex;
    indexBufferIndex = SetIndexData(
      index,
      indexBufferIndex,
      structSize,
      bitIndex,
      bitSize,
      0,
      StructPropertyTypes.Boolean
    );
    bitIndex++;
    if (bitIndex >= 8) {
      structSize++;
      bitIndex = 0;
    }
  }

  /*
[Ranged Numbers]
Packed into the bits after the booleans, largest first. A number never crosses a byte.
*/
  for (let size = 8; size >= 1; size--) {
    const properties = numbers[size];
    if (!properties) continue;
    for (const numberProperty of properties) {
      if (bitIndex + size > 8) {
        structSize++;
        bitIndex = 0;
      }
      indexMap[numberProperty.id] = indexBufferIndex;
      indexBufferIndex = SetIndexData(
        index,
        indexBufferIndex,
        structSize,
        bitIndex,
        size,
        0,
        StructPropertyTypes.Boolean
      );
      bitIndex += size;
      if (bitIndex >= 8) {
        structSize++;
        bitIndex = 0;
      }
    }
  }

  /*
[Typed Numbers]
*/
  bitIndex = 0;
  structSize++;
  typedNumbers.forEach((properties, type) => {
    const byteSize = BinaryUtil.getTypedSize(type);
    for (let i = 0; i < properties.length; i++) {
      const typedNumberProperty = properties[i];
      indexMap[typedNumberProperty.id] = indexBufferIndex;
      indexBufferIndex = SetIndexData(
        index,
        indexBufferIndex,
        structSize,
        0,
        typedNumberProperty.numberType,
        0,
        StructPropertyTypes.TypedNumber
      );
      structSize += byteSize;
    }
  });
  /*
[Typed Numbers Arrays]
*/
  structSize++;
  typedNumbersArrays.forEach((properties, type) => {
    const byteSize = BinaryUtil.getTypedSize(type);
    for (let i = 0; i < properties.length; i++) {
      const typedNumberArrayProperty = properties[i];
      indexMap[typedNumberArrayProperty.id] = indexBufferIndex;
      indexBufferIndex = SetIndexData(
        index,
        indexBufferIndex,
        structSize,
        0,
        typedNumberArrayProperty.numberType,
        typedNumberArrayProperty.length,
        StructPropertyTypes.TypedNumberArray
      );
      structSize += byteSize * typedNumberArrayProperty.length;
    }
  });

  /*
[vector 2s]
*/
  structSize++;
  vector2s.forEach((properties, type) => {
    const byteSize = BinaryUtil.getTypedSize(type);
    for (let i = 0; i < properties.length; i++) {
      const vector2Property = properties[i];
      indexMap[vector2Property.id] = indexBufferIndex;
      indexBufferIndex = SetIndexData(
        index,
        indexBufferIndex,
        structSize,
        0,
        vector2Property.numberType,
        2,
        StructPropertyTypes.Vector2
      );
      structSize += byteSize * 2;
    }
  });

  /*
[vector 3s]
*/
  structSize++;
  vector3s.forEach((properties, type) => {
    const byteSize = BinaryUtil.getTypedSize(type);
    for (let i = 0; i < properties.length; i++) {
      const Property = properties[i];
      indexMap[Property.id] = indexBufferIndex;
      indexBufferIndex = SetIndexData(
        index,
        indexBufferIndex,
        structSize,
        0,
        Property.numberType,
        3,
        StructPropertyTypes.Vector3
      );
      structSize += byteSize * 3;
    }
  });

  /*
[vector 4s]
*/
  structSize++;
  vector4s.forEach((properties, type) => {
    const byteSize = BinaryUtil.getTypedSize(type);
    for (let i = 0; i < properties.length; i++) {
      const Property = properties[i];
      indexMap[Property.id] = indexBufferIndex;
      indexBufferIndex = SetIndexData(
        index,
        indexBufferIndex,
        structSize,
        0,
        Property.numberType,
        4,
        StructPropertyTypes.Vector4
      );
      structSize += byteSize * 4;
    }
  });
  /*
[bit arrays]
*/
  structSize++;
  bitArrays.forEach((properties) => {
    const byteSize = Math.ceil(properties.length / 8) + 1;
    indexMap[properties.id] = indexBufferIndex;
    indexBufferIndex = SetIndexData(
      index,
      indexBufferIndex,
      structSize,
      0,
      byteSize,
      properties.length,
      StructPropertyTypes.BitArray
    );
    structSize += byteSize;
  });

  /*
[Create Remote Property Manager Data]
*/
  const remoteData: BinaryStructData = {
    bufferSize: structSize * structArrayIndexes,
    buffer: new ArrayBuffer(0),
    indexBuffer,
    indexMap,
    propertyDefaults,
    structSize,
    structArrayIndexes,
  };
  return remoteData;
}
