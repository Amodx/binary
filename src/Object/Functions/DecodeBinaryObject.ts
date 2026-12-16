import {
  BinaryObjectMarkers,
  markerToNumberType,
} from "../Constants/BinaryObjectMarkers.js";
import { ByteReader } from "./ByteReader.js";
import { setKey } from "./ValueTypes.js";

/**Decodes one value of the current (version 1) format. The reader must be past the header. */
export function decodeValue(reader: ByteReader): any {
  const marker = reader.u8() as BinaryObjectMarkers;
  switch (marker) {
    case BinaryObjectMarkers.Undefined:
      return reader.out(marker, undefined);
    case BinaryObjectMarkers.Null:
      return reader.out(marker, null);
    case BinaryObjectMarkers.Boolean:
      return reader.out(marker, reader.u8() !== 0);
    case BinaryObjectMarkers.Object: {
      const count = reader.varuint();
      const object: Record<string, any> = {};
      for (let i = 0; i < count; i++) {
        const key = reader.utf8(reader.varuint());
        setKey(object, key, decodeValue(reader));
      }
      return reader.out(marker, object);
    }
    case BinaryObjectMarkers.Array: {
      const count = reader.varuint();
      //each element takes at least one byte
      reader.need(count);
      const array = new Array(count);
      for (let i = 0; i < count; i++) array[i] = decodeValue(reader);
      return reader.out(marker, array);
    }
    case BinaryObjectMarkers.String:
      return reader.out(marker, reader.utf8(reader.varuint()));
    case BinaryObjectMarkers.Json:
      return reader.out(marker, JSON.parse(reader.utf8(reader.varuint())));
    case BinaryObjectMarkers.ArrayBuffer:
      return reader.out(marker, reader.arrayBuffer(reader.varuint()));
    case BinaryObjectMarkers.TypedArray: {
      const type = reader.u8();
      const array = reader.typedArray(type, reader.varuint());
      return reader.out(marker, array, type);
    }
  }
  const numberType = markerToNumberType(marker);
  if (numberType === undefined)
    throw new Error(
      `BinaryObject: unknown marker ${marker} at byte ${reader.pos - 1}.`
    );
  return reader.out(marker, reader.number(numberType));
}
