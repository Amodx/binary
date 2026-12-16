import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { BinaryObject } from "../src/Object/BinaryObject";
import { TypedNodes } from "../src/Object/TypedNodes";
import { BinaryNumberTypes } from "../src/Constants/BinaryTypes";
import { BinaryObjectMarkers } from "../src/Object/Constants/BinaryObjectMarkers";

const roundTrip = <T>(value: T): T =>
  BinaryObject.bufferToObject<T>(BinaryObject.objectToBuffer(value));

describe("BinaryObject", () => {
  it("round trips the README example", () => {
    const player = {
      name: "Steve",
      health: 20,
      position: [10, 64, 10],
      inventory: new Uint16Array([1, 2, 3]),
    };
    const decoded = roundTrip(player);
    expect(decoded).toEqual(player);
    expect(decoded.inventory).toBeInstanceOf(Uint16Array);
  });

  it("round trips every primitive type", () => {
    const value = {
      string: "héllo wörld 🎮",
      empty: "",
      int: 42,
      negative: -7,
      float: 3.141592653589793,
      big: Number.MAX_SAFE_INTEGER,
      yes: true,
      no: false,
      nothing: null,
      missing: undefined,
    };
    expect(roundTrip(value)).toEqual(value);
  });

  it("keeps undefined distinct from null", () => {
    const decoded = roundTrip({ a: undefined, b: null, list: [undefined, null] });
    expect("a" in decoded).toBe(true);
    expect(decoded.a).toBeUndefined();
    expect(decoded.b).toBeNull();
    expect(decoded.list).toEqual([undefined, null]);
    expect(decoded.list[0]).toBeUndefined();
  });

  it("round trips nested objects and arrays", () => {
    const value = {
      a: { b: { c: [1, [2, [3, { d: "deep" }]]] } },
      list: [{ id: 1 }, { id: 2 }],
      emptyObject: {},
      emptyArray: [],
    };
    expect(roundTrip(value)).toEqual(value);
  });

  it("round trips a top level array", () => {
    expect(roundTrip([1, "two", { three: 3 }])).toEqual([1, "two", { three: 3 }]);
  });

  it("keeps every typed array type", () => {
    const value = {
      i8: new Int8Array([-128, 0, 127]),
      u8: new Uint8Array([0, 255]),
      u8c: new Uint8ClampedArray([0, 255]),
      i16: new Int16Array([-32768, 32767]),
      u16: new Uint16Array([0, 65535]),
      i32: new Int32Array([-(2 ** 31), 2 ** 31 - 1]),
      u32: new Uint32Array([0, 2 ** 32 - 1]),
      f32: new Float32Array([1.5, -2.25]),
      f64: new Float64Array([Math.PI, -Math.E]),
      bi64: new BigInt64Array([-(2n ** 63n), 2n ** 63n - 1n]),
      bu64: new BigUint64Array([0n, 2n ** 64n - 1n]),
    };
    const decoded = roundTrip(value);
    for (const key of Object.keys(value) as (keyof typeof value)[]) {
      expect(decoded[key], key).toBeInstanceOf(value[key].constructor);
      expect(decoded[key], key).toEqual(value[key]);
    }
  });

  it("only encodes the visible part of a typed array view", () => {
    const backing = new Uint8Array([9, 9, 1, 2, 3, 9]);
    const decoded = roundTrip({ data: backing.subarray(2, 5) });
    expect(Array.from(decoded.data)).toEqual([1, 2, 3]);
  });

  it("round trips ArrayBuffers", () => {
    const buffer = new Uint8Array([1, 2, 3, 4]).buffer;
    const decoded = roundTrip({ buffer });
    expect(new Uint8Array(decoded.buffer as ArrayBuffer)).toEqual(
      new Uint8Array([1, 2, 3, 4]),
    );
  });

  it("decodes typed arrays into shared memory when asked", () => {
    BinaryObject.setUseSharedMemory(true);
    try {
      const decoded = roundTrip({ data: new Float32Array([1, 2]) });
      expect(decoded.data.buffer).toBeInstanceOf(SharedArrayBuffer);
      expect(Array.from(decoded.data)).toEqual([1, 2]);
    } finally {
      BinaryObject.setUseSharedMemory(false);
    }
  });

  it("creates typed array nodes from plain arrays", () => {
    const decoded = roundTrip({
      list: TypedNodes.typedArray(BinaryNumberTypes.Int16, [-1, 2, 300]),
    });
    expect(decoded.list).toBeInstanceOf(Int16Array);
    expect(Array.from(decoded.list as any)).toEqual([-1, 2, 300]);
  });

  it("stores explicitly typed numbers at their type's precision", () => {
    const decoded = roundTrip({
      byte: TypedNodes.uint8(200),
      short: TypedNodes.int16(-1234),
      float: TypedNodes.float32(0.1),
      list: TypedNodes.typedArray(BinaryNumberTypes.Uint8, new Uint8Array([4, 5])),
    });
    expect(decoded.byte).toBe(200);
    expect(decoded.short).toBe(-1234);
    expect(decoded.float).toBeCloseTo(0.1, 6);
    expect(decoded.float).not.toBe(0.1);
    expect(Array.from(decoded.list as any)).toEqual([4, 5]);
  });

  it("is smaller than JSON for numeric data", () => {
    const data = { values: new Float32Array(1000).fill(1.2345) };
    const json = JSON.stringify({ values: Array.from(data.values) });
    expect(BinaryObject.objectToBuffer(data).byteLength).toBeLessThan(json.length);
  });

  it("decodes from an offset inside a larger buffer", () => {
    const encoded = new Uint8Array(BinaryObject.objectToBuffer({ ok: true }));
    const padded = new Uint8Array(encoded.length + 16);
    padded.set(encoded, 8);
    expect(
      BinaryObject.bufferToObject(padded.buffer, 8, encoded.byteLength),
    ).toEqual({ ok: true });
  });

  it("round trips top level primitives", () => {
    for (const value of [1, -2.5, "text", true, null, undefined, 10n]) {
      expect(roundTrip(value)).toEqual(value);
    }
  });

  it("round trips edge case numbers", () => {
    const value = {
      negZero: -0,
      nan: NaN,
      inf: Infinity,
      negInf: -Infinity,
      u32max: 2 ** 32 - 1,
      i32min: -(2 ** 31),
      beyond32: 2 ** 40 + 1,
      f32exact: 0.5,
      tiny: 5e-324,
    };
    const decoded = roundTrip(value);
    expect(Object.is(decoded.negZero, -0)).toBe(true);
    expect(decoded).toEqual(value);
  });

  it("stores plain numbers in the smallest exact type", () => {
    const size = (n: number) => BinaryObject.objectToBuffer(n).byteLength - 4;
    expect(size(5)).toBe(2);
    expect(size(-5)).toBe(2);
    expect(size(1000)).toBe(3);
    expect(size(100000)).toBe(5);
    expect(size(1.5)).toBe(5);
    expect(size(0.1)).toBe(9);
  });

  it("round trips bigints", () => {
    const value = { small: -5n, big: 2n ** 64n - 1n, list: [1n, 2n] };
    expect(roundTrip(value)).toEqual(value);
    expect(() => BinaryObject.objectToBuffer(2n ** 64n)).toThrow();
  });

  it("supports long and unicode keys", () => {
    const value = { ["k".repeat(1000)]: 1, ["ключ🎮"]: 2 };
    expect(roundTrip(value)).toEqual(value);
  });

  it("does not let a __proto__ key change the prototype", () => {
    const decoded = roundTrip(JSON.parse('{"__proto__": {"polluted": 1}}'));
    expect(Object.getPrototypeOf(decoded)).toBe(Object.prototype);
    expect(Object.keys(decoded)).toEqual(["__proto__"]);
    expect((decoded as any).polluted).toBeUndefined();
  });

  it("encodes typed array subclasses as their base type", () => {
    class Bytes extends Uint8Array {}
    const decoded = roundTrip({ data: new Bytes([1, 2]) });
    expect(decoded.data).toBeInstanceOf(Uint8Array);
    expect(Array.from(decoded.data)).toEqual([1, 2]);
  });

  it("round trips typed nodes", () => {
    const nodes = BinaryObject.objectToTypedNodes({
      a: 1,
      b: [TypedNodes.float32(1.5), "x"],
      c: TypedNodes.json({ deep: true }),
    });
    const buffer = BinaryObject.typedNodeToBuffer(nodes);
    const decoded = BinaryObject.bufferToTypedNodes<any>(buffer);
    expect(decoded.value.a.marker).toBe(BinaryObjectMarkers.Uint8);
    expect(decoded.value.b.value[0].marker).toBe(BinaryObjectMarkers.Float32);
    expect(decoded.value.c.marker).toBe(BinaryObjectMarkers.Json);
    expect(BinaryObject.typedNodeToBuffer(decoded)).toEqual(buffer);
  });

  describe("versioning", () => {
    it("writes the ABO header and current version", () => {
      const bytes = new Uint8Array(BinaryObject.objectToBuffer({}));
      expect(Array.from(bytes.subarray(0, 4))).toEqual([0x41, 0x42, 0x4f, 1]);
      expect(BinaryObject.getVersion(bytes)).toBe(BinaryObject.version);
    });

    it("rejects data that is not a binary object", () => {
      const notBinaryObject = new Uint8Array([0x01, 0x00, 0x7b, 0x7d]);
      expect(BinaryObject.getVersion(notBinaryObject)).toBe(-1);
      expect(() => BinaryObject.bufferToObject(notBinaryObject.buffer)).toThrow(
        /not a binary object/
      );
    });

    it("rejects data from a newer version", () => {
      const bytes = new Uint8Array(BinaryObject.objectToBuffer({ a: 1 }));
      bytes[3] = BinaryObject.version + 1;
      expect(() => BinaryObject.bufferToObject(bytes.buffer)).toThrow(/version/);
    });

    it("throws on truncated data instead of returning garbage", () => {
      const bytes = new Uint8Array(
        BinaryObject.objectToBuffer({ list: [1, 2, 3], text: "hello" })
      );
      for (let i = 1; i < bytes.length; i++) {
        expect(() => BinaryObject.bufferToObject(bytes.slice(0, i).buffer)).toThrow();
      }
    });
  });

  it("round trips any JSON value", () => {
    const json = fc.jsonValue({ maxDepth: 4 }).filter(
      // "__proto__" keys can't round trip through a plain object.
      (v) => !JSON.stringify(v).includes('"__proto__"'),
    );
    fc.assert(
      fc.property(json, (value) => {
        expect(roundTrip({ value })).toEqual({ value });
      }),
      { numRuns: 300 },
    );
  });
});
