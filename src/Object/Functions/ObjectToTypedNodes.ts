import { TypedNode } from "../Classes/TypedNode.js";
import { BinaryObjectMarkers } from "../Constants/BinaryObjectMarkers.js";
import {
  bigintMarker,
  isArrayBuffer,
  isBlob,
  numberMarker,
  typedArrayType,
} from "./ValueTypes.js";

/**Turns a plain value into the `TypedNode` tree `objectToBuffer` would write. */
export function objectToTypedNodes(value: any): TypedNode<any> {
  if (value instanceof TypedNode) return value;
  switch (typeof value) {
    case "undefined":
      return new TypedNode(BinaryObjectMarkers.Undefined, undefined);
    case "boolean":
      return new TypedNode(BinaryObjectMarkers.Boolean, value);
    case "number":
      return new TypedNode(numberMarker(value), value);
    case "bigint":
      return new TypedNode(bigintMarker(value), value);
    case "string":
      return new TypedNode(BinaryObjectMarkers.String, value);
    case "object": {
      if (value === null) return new TypedNode(BinaryObjectMarkers.Null, null);
      if (Array.isArray(value))
        return new TypedNode(
          BinaryObjectMarkers.Array,
          value.map(objectToTypedNodes)
        );
      if (isArrayBuffer(value))
        return new TypedNode(BinaryObjectMarkers.ArrayBuffer, value);
      if (ArrayBuffer.isView(value)) {
        const type = typedArrayType(value);
        if (type === undefined)
          throw new Error(
            `BinaryObject: unsupported view type ${value.constructor?.name}.`
          );
        return new TypedNode(BinaryObjectMarkers.TypedArray, value, type);
      }
      if (isBlob(value))
        return new TypedNode(BinaryObjectMarkers.Undefined, undefined);
      const object: Record<string, TypedNode<any>> = {};
      for (const key of Object.keys(value)) {
        if (isBlob(value[key])) continue;
        object[key] = objectToTypedNodes(value[key]);
      }
      return new TypedNode(BinaryObjectMarkers.Object, object);
    }
  }
  throw new Error(`BinaryObject: unsupported type "${typeof value}".`);
}
