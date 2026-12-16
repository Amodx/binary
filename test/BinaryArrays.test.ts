import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { BitArray } from "../src/Arrays/BitArray";
import { HalfNibbleArray } from "../src/Arrays/HalfNibbleArray";
import { NibbleArray } from "../src/Arrays/NibbleArray";
import { BinaryBuffer } from "../src/Buffer/BinaryBuffer";
import { BinaryBufferFormat } from "../src/Buffer/BinaryBuffer.types";

const packedArrays = [
  { name: "BitArray", Class: BitArray, perByte: 8, max: 1 },
  { name: "HalfNibbleArray", Class: HalfNibbleArray, perByte: 4, max: 3 },
  { name: "NibbleArray", Class: NibbleArray, perByte: 2, max: 15 },
] as const;

for (const { name, Class, perByte, max } of packedArrays) {
  describe(name, () => {
    it("stores values independently (property test)", () => {
      fc.assert(
        fc.property(
          fc.array(fc.integer({ min: 0, max }), { minLength: 1, maxLength: 64 }),
          (values) => {
            const bytes = Math.ceil(values.length / perByte);
            const array = new Class(new Uint8Array(bytes).buffer);
            expect(array.length).toBe(bytes * perByte);
            values.forEach((v, i) => array.set(i, v));
            values.forEach((v, i) => expect(array.get(i)).toBe(v));
          },
        ),
      );
    });

    it("supports index access through the proxy", () => {
      const array = new Class(new Uint8Array(2).buffer);
      array[1] = max;
      expect(array[1]).toBe(max);
      expect(array.get(1)).toBe(max);
      expect(array[0]).toBe(0);
    });

    it("throws on out of range indexes", () => {
      const array = new Class(new Uint8Array(1).buffer);
      expect(() => array.get(-1)).toThrow(RangeError);
      expect(() => array.get(perByte)).toThrow(RangeError);
    });

    it("respects the offset of a subarray view", () => {
      const bytes = new Uint8Array(4);
      const view = new Class(bytes.subarray(2) as any);
      view.set(0, max);
      expect(bytes[0]).toBe(0);
      expect(bytes[2]).not.toBe(0);
    });
  });
}

describe("BinaryBuffer", () => {
  it("reads values for each packed format", () => {
    const bytes = new Uint8Array([0b10110001]);
    const read = (format: BinaryBufferFormat) =>
      new BinaryBuffer(BinaryBuffer.Create({ format, buffer: bytes.buffer }));
    expect(read(BinaryBufferFormat.Uint8).getValue(0)).toBe(0b10110001);
    expect(read(BinaryBufferFormat.BitArray).getLength()).toBe(8);
    expect(read(BinaryBufferFormat.NibbleArray).getLength()).toBe(2);
    expect(read(BinaryBufferFormat.HalfNibbleArray).getLength()).toBe(4);
  });

  it("treats a number buffer as a single repeated value", () => {
    const buffer = new BinaryBuffer(
      BinaryBuffer.Create({ format: BinaryBufferFormat.Uint8, buffer: 7, byteLength: 10 }),
    );
    expect(buffer.isValue).toBe(true);
    expect(buffer.getValue(3)).toBe(7);
  });

  it("compares buffers by content", () => {
    const a = BinaryBuffer.Create({ buffer: new Uint8Array([1, 2, 3]).buffer });
    const b = BinaryBuffer.Create({ buffer: new Uint8Array([1, 2, 3]).buffer });
    const c = BinaryBuffer.Create({ buffer: new Uint8Array([1, 2, 4]).buffer });
    expect(BinaryBuffer.Compare(a, b)).toBe(true);
    expect(BinaryBuffer.Compare(a, c)).toBe(false);
  });

  for (const compressed of [false, true]) {
    it(`round trips through JSON (compressed: ${compressed})`, async () => {
      const bytes = new Uint8Array(512).map((_, i) => i % 16);
      const data = BinaryBuffer.Create({
        format: BinaryBufferFormat.NibbleArray,
        buffer: bytes.buffer,
      });
      const json = await BinaryBuffer.ToJSON(data, compressed);
      const restored = await BinaryBuffer.FromJSON(JSON.parse(JSON.stringify(json)));
      expect(restored.format).toBe(BinaryBufferFormat.NibbleArray);
      expect(BinaryBuffer.Compare(data, restored)).toBe(true);
    });
  }
});
