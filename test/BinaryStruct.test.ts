import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { BinaryStruct } from "../src/Struct/Classes/BinaryStruct";
import { BinaryNumberTypes } from "../src/Constants/BinaryTypes";
import { BinaryUtil } from "../src/Util/BinaryUtil";

type Voxel = {
  id: number;
  light: number;
  solid: number;
  open: number;
  level: number;
  flags: number[];
  heights: number[];
};

const createVoxelStruct = (count = 10, shared = false) => {
  const struct = new BinaryStruct("voxel");
  struct.registerProperty(
    { id: "id", type: "typed-number", numberType: BinaryNumberTypes.Uint16 },
    { id: "light", type: "typed-number", numberType: BinaryNumberTypes.Uint8 },
    { id: "solid", type: "boolean" },
    { id: "open", type: "boolean" },
    { id: "level", type: "number", range: [0, 15] },
    { id: "flags", type: "bit-array", length: 8 },
    {
      id: "heights",
      type: "typed-number-array",
      numberType: BinaryNumberTypes.Float32,
      length: 4,
    },
  );
  struct.init({
    numberOfIndexes: count,
    indexBufferMode: shared ? "shared" : "normal",
  });
  return struct;
};

describe("BinaryStruct", () => {
  it("reads back the values that were set", () => {
    const struct = createVoxelStruct();
    struct.setStructArrayIndex(5);
    struct.setProperty("id", 12);
    struct.setProperty("light", 15);
    struct.setProperty("solid", 1);
    struct.setProperty("level", 9);
    expect(struct.getProperty("id")).toBe(12);
    expect(struct.getProperty("level")).toBe(9);
    expect(struct.getProperty("light")).toBe(15);
    expect(struct.getProperty("solid")).toBe(1);
    expect(struct.getProperty("open")).toBe(0);
  });

  it("packs booleans into shared bits without overlap", () => {
    const struct = createVoxelStruct();
    struct.setProperty("solid", 1);
    struct.setProperty("open", 0);
    expect(struct.getProperty("solid")).toBe(1);
    expect(struct.getProperty("open")).toBe(0);
    struct.setProperty("open", 1);
    struct.setProperty("solid", 0);
    expect(struct.getProperty("open")).toBe(1);
    expect(struct.getProperty("solid")).toBe(0);
  });

  it("keeps each struct index separate", () => {
    const struct = createVoxelStruct(100);
    for (let i = 0; i < 100; i++) {
      struct.setStructArrayIndex(i);
      struct.setProperty("id", i * 3);
      struct.setProperty("light", i % 16);
      struct.setProperty("solid", i % 2);
    }
    for (let i = 0; i < 100; i++) {
      struct.setStructArrayIndex(i);
      expect(struct.getProperty("id")).toBe(i * 3);
      expect(struct.getProperty("light")).toBe(i % 16);
      expect(struct.getProperty("solid")).toBe(i % 2);
    }
  });

  it("reads and writes array properties", () => {
    const struct = createVoxelStruct();
    struct.setStructArrayIndex(3);
    for (let i = 0; i < 8; i++) struct.setArrayPropertyValue("flags", i, i % 3 === 0 ? 1 : 0);
    for (let i = 0; i < 4; i++) struct.setArrayPropertyValue("heights", i, i + 0.5);
    for (let i = 0; i < 8; i++)
      expect(struct.getArrayPropertyValue("flags", i)).toBe(i % 3 === 0 ? 1 : 0);
    for (let i = 0; i < 4; i++)
      expect(struct.getArrayPropertyValue("heights", i)).toBe(i + 0.5);
  });

  it("throws for unknown properties and non array access", () => {
    const struct = createVoxelStruct();
    expect(() => struct.getProperty("nope")).toThrow(/does not exist/);
    expect(() => struct.getArrayPropertyValue("id", 0)).toThrow(/not an array/);
  });

  it("survives any sequence of writes (property test)", () => {
    const struct = createVoxelStruct(20);
    const write = fc.record({
      index: fc.integer({ min: 0, max: 19 }),
      id: fc.integer({ min: 0, max: 65535 }),
      light: fc.integer({ min: 0, max: 255 }),
      solid: fc.integer({ min: 0, max: 1 }),
      open: fc.integer({ min: 0, max: 1 }),
      level: fc.integer({ min: 0, max: 15 }),
    });
    fc.assert(
      fc.property(fc.array(write, { maxLength: 50 }), (writes) => {
        const expected = new Map<number, (typeof writes)[number]>();
        for (const w of writes) {
          struct.setStructArrayIndex(w.index);
          struct.setProperty("id", w.id);
          struct.setProperty("light", w.light);
          struct.setProperty("solid", w.solid);
          struct.setProperty("open", w.open);
          struct.setProperty("level", w.level);
          expected.set(w.index, w);
        }
        for (const [index, w] of expected) {
          struct.setStructArrayIndex(index);
          expect(struct.getProperty("id")).toBe(w.id);
          expect(struct.getProperty("light")).toBe(w.light);
          expect(struct.getProperty("solid")).toBe(w.solid);
          expect(struct.getProperty("open")).toBe(w.open);
          expect(struct.getProperty("level")).toBe(w.level);
        }
      }),
    );
  });

  it("is usable right after init and accepts a caller supplied buffer", () => {
    const struct = new BinaryStruct("init");
    struct.registerProperty({ id: "a", type: "typed-number", numberType: BinaryNumberTypes.Uint8 });
    const data = struct.init({ numberOfIndexes: 3 });
    expect(struct.getBuffer().byteLength).toBe(data.bufferSize);
    struct.setProperty("a", 7);
    expect(struct.getProperty("a")).toBe(7);
    struct.setBuffer(new ArrayBuffer(data.bufferSize));
    expect(struct.getProperty("a")).toBe(0);
  });

  it("works on a shared buffer", () => {
    const struct = createVoxelStruct(4, true);
    struct.setStructArrayIndex(2);
    struct.setProperty("id", 500);
    expect(struct.getProperty("id")).toBe(500);
    expect(struct.getBuffer()).toBeInstanceOf(SharedArrayBuffer);
  });
});

describe("Instantiated structs", () => {
  it("read and write the same buffer as the struct", () => {
    const struct = createVoxelStruct();
    struct.setStructArrayIndex(5);
    struct.setProperty("id", 12);
    const voxel = struct.instantiate<Voxel>();
    voxel.setIndex(5);
    expect(voxel.id).toBe(12);
    voxel.light = 10;
    expect(struct.getProperty("light")).toBe(10);
  });

  it("can move between indexes", () => {
    const struct = createVoxelStruct();
    const voxel = struct.instantiate<Voxel>();
    voxel.setIndex(1);
    voxel.id = 111;
    voxel.setIndex(2);
    voxel.id = 222;
    voxel.setIndex(1);
    expect(voxel.id).toBe(111);
  });

  it("serializes and deserializes", () => {
    const struct = createVoxelStruct();
    const voxel = struct.instantiate<Voxel>();
    voxel.setIndex(0);
    voxel.id = 7;
    voxel.light = 3;
    voxel.solid = 1;
    voxel.level = 4;
    const data = voxel.serialize();
    expect(data).toMatchObject({ id: 7, light: 3, solid: true, open: false, level: 4 });
    expect(voxel.getKeys()).toEqual(
      expect.arrayContaining(["id", "light", "solid", "open", "level", "flags", "heights"]),
    );

    voxel.setIndex(1);
    voxel.deserialize(data);
    expect(voxel.serialize()).toEqual(data);
  });
});

describe("ranged number properties", () => {
  const create = (...ranges: [string, number, number][]) => {
    const struct = new BinaryStruct("ranged");
    struct.registerProperty(
      { id: "flag", type: "boolean" },
      ...ranges.map(([id, min, max]) => ({ id, type: "number" as const, range: [min, max] as [number, number] })),
    );
    struct.init({ numberOfIndexes: 4 });
    return struct;
  };

  it("stores the full range for many sizes without overlapping", () => {
    const maxes = [1, 3, 7, 15, 16, 100, 255, 256, 1000, 65535, 65536, 1_000_000];
    const struct = create(...maxes.map((max) => [`n${max}`, 0, max] as [string, number, number]));
    for (let index = 0; index < 4; index++) {
      struct.setStructArrayIndex(index);
      struct.setProperty("flag", index % 2);
      for (const max of maxes) struct.setProperty(`n${max}`, index % 2 ? max : max - 1);
    }
    for (let index = 0; index < 4; index++) {
      struct.setStructArrayIndex(index);
      expect(struct.getProperty("flag")).toBe(index % 2);
      for (const max of maxes)
        expect(struct.getProperty(`n${max}`), `n${max}`).toBe(index % 2 ? max : max - 1);
    }
  });

  it("packs small ranges into bits", () => {
    const packed = create(["a", 0, 15], ["b", 0, 15], ["c", 0, 3], ["d", 0, 3]);
    const typed = new BinaryStruct("typed");
    typed.registerProperty(
      { id: "flag", type: "boolean" },
      ...["a", "b", "c", "d"].map((id) => ({ id, type: "typed-number" as const, numberType: BinaryNumberTypes.Uint8 })),
    );
    typed.init();
    expect(packed.structSize).toBeLessThan(typed.structSize);
  });

  it("rejects negative ranges", () => {
    expect(() => create(["neg", -1, 10])).toThrow(/start at 0/);
  });
});

describe("BinaryUtil.calculateBitsNeeded", () => {
  it("returns the bits needed to hold every value in the range", () => {
    expect(BinaryUtil.calculateBitsNeeded(0, 1)).toBe(1);
    expect(BinaryUtil.calculateBitsNeeded(0, 15)).toBe(4);
    expect(BinaryUtil.calculateBitsNeeded(0, 16)).toBe(5);
    expect(BinaryUtil.calculateBitsNeeded(0, 255)).toBe(8);
    expect(BinaryUtil.calculateBitsNeeded(0, 256)).toBe(9);
    expect(BinaryUtil.calculateBitsNeeded(5, 5)).toBe(1);
  });
});
