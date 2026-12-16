<h1 align="center">
@amodx/binary
</h1>

<p align="center">
<b>Turn objects into binary and back, and pack data into tight binary structs.</b>
</p>

<p align="center">
<a href="https://www.npmjs.com/package/@amodx/binary"><img src="https://img.shields.io/npm/v/@amodx/binary?color=8A2BE2&label=@amodx/binary" alt="npm version"></a>
<a href="./LICENSE.md"><img src="https://img.shields.io/badge/license-MIT-8A2BE2" alt="license"></a>
<a href="https://github.com/Amodx/binary/actions/workflows/test.yml"><img src="https://github.com/Amodx/binary/actions/workflows/test.yml/badge.svg" alt="tests"></a>
</p>

---

This library has three main parts:

- **Binary Object.** Encode almost any JavaScript object (including typed
  arrays) into an `ArrayBuffer` and decode it back. Smaller and faster than
  JSON for data with a lot of numbers in it.
- **Binary Struct.** Define a layout of properties (numbers, booleans, bit
  arrays, vectors) and read and write them directly from a buffer. A buffer can
  hold many structs back to back and it can be a `SharedArrayBuffer` so it can
  be shared between threads.
- **Binary Buffer.** A small format for storing arrays of values at different
  bit sizes (bits, half nibbles, nibbles, bytes, and so on) that can be turned
  into JSON with optional compression.

## Install

```console
npm install @amodx/binary
```

## Binary Object

```ts
import { BinaryObject } from "@amodx/binary";

const buffer = BinaryObject.objectToBuffer({
  name: "Steve",
  health: 20,
  position: [10, 64, 10],
  inventory: new Uint16Array([1, 2, 3]),
});

const player = BinaryObject.bufferToObject<{
  name: string;
  health: number;
  position: number[];
  inventory: Uint16Array;
}>(buffer);
```

Typed arrays come back out as typed arrays. If you want them to be backed by
shared memory call `BinaryObject.setUseSharedMemory(true)` before decoding.

### Format and versions

Every buffer starts with a 4 byte header: `"ABO"` and the format version
(`BinaryObject.version`, currently `1`). After it comes one value:

| Marker | Value | Payload |
| --- | --- | --- |
| 0 / 1 | `undefined` / `null` | none |
| 2 | boolean | 1 byte (1 = true) |
| 3 | object | varuint count, then count × (varuint key length, UTF-8 key, value) |
| 4 | array | varuint count, then count values |
| 5 / 6 | string / JSON | varuint byte length, UTF-8 |
| 7 | `ArrayBuffer` | varuint byte length, bytes |
| 8 | typed array | 1 byte `BinaryNumberTypes`, varuint length, little endian elements |
| 16 + `BinaryNumberTypes` | number | the number, little endian |

Plain numbers are written in the smallest type that keeps them exact (`5` is
2 bytes, `0.1` is a Float64). Use `TypedNodes` (`BinaryObject.nodes`) to force a type.

```ts
BinaryObject.getVersion(buffer); // 1, or -1 if not a binary object
```

`bufferToObject` throws on data that is not a binary object, data from a newer
version, or truncated data.

## Binary Struct

```ts
import { BinaryStruct, BinaryNumberTypes } from "@amodx/binary";

const struct = new BinaryStruct("voxel");
struct.registerProperty(
  { id: "id", type: "typed-number", numberType: BinaryNumberTypes.Uint16 },
  { id: "light", type: "typed-number", numberType: BinaryNumberTypes.Uint8 },
  { id: "solid", type: "boolean" }, //booleans are packed into single bits
  { id: "flags", type: "bit-array", length: 8 }
);

//create space for 1000 voxels
struct.init({ numberOfIndexes: 1000 });

struct.setStructArrayIndex(5);
struct.setProperty("id", 12);
struct.setProperty("light", 15);
struct.setProperty("solid", 1);

struct.getProperty("light"); // 15
```

### Struct Instances

If you would rather work with a plain looking object you can instantiate the
struct. It uses the same buffer and starts at the struct's current index.
Reading and writing the properties goes straight to the buffer.

```ts
const voxel = struct.instantiate<{ id: number; light: number; solid: number }>();
voxel.setIndex(5);

voxel.light = 10;
console.log(voxel.id); // 12

const json = voxel.serialize();
```

## Binary Buffer

```ts
import { BinaryBuffer, BinaryBufferFormat } from "@amodx/binary/Buffer";

const data = BinaryBuffer.Create({
  format: BinaryBufferFormat.NibbleArray,
  buffer: new Uint8Array(512).buffer,
});

//save as JSON with gzip compression
const json = await BinaryBuffer.ToJSON(data, true);
const restored = await BinaryBuffer.FromJSON(json);
```

---

Part of the [Amodx](https://github.com/Amodx/Libraries) libraries. You can get
all of them at once with [@amodx/suite](https://www.npmjs.com/package/@amodx/suite).
