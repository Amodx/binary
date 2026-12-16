import {
  BinaryBufferCompressedTypes,
  BinaryBufferData,
  JSONBinaryBufferData,
} from "../BinaryBuffer.types";

export async function BinaryBufferFromJSON(
  data: JSONBinaryBufferData
): Promise<BinaryBufferData> {
  let raw: number | Uint8Array;
  if (data.base64) {
    let binary = atob(data.base64);
    raw = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      raw[i] = binary.charCodeAt(i);
    }
    if (data.compression) {
      const ds = new DecompressionStream(data.compression);
      const writer = ds.writable.getWriter();
      writer.write(raw as any);
      writer.close();
      const decompressed = await new Response(ds.readable).arrayBuffer();
      raw = new Uint8Array(decompressed);
    }
  } else if (typeof data.value == "number") {
    raw = data.value;
  } else {
    throw new Error(`Error converting binary buffer json. `);
  }

  return {
    format: data.format,
    byteLength: data.byteLength,
    buffer: typeof raw === "number" ? raw : raw.buffer,
  };
}

export async function BinaryBufferToJSON(
  data: BinaryBufferData,
  compression?: boolean | BinaryBufferCompressedTypes
): Promise<JSONBinaryBufferData> {
  if (typeof data.buffer === "number") {
    return {
      format: data.format,
      byteLength: data.byteLength,
      value: data.buffer,
    };
  }

  let input = new Uint8Array(data.buffer);
  //compression streams do not accept views over shared memory
  if (
    compression &&
    typeof SharedArrayBuffer !== "undefined" &&
    data.buffer instanceof SharedArrayBuffer
  ) {
    input = input.slice();
  }

  let bufferToEncode = input;

  if (compression) {
    compression =
      typeof compression == "boolean"
        ? BinaryBufferCompressedTypes.Gzip
        : compression;
    const cs = new CompressionStream(compression);
    const writer = cs.writable.getWriter();
    writer.write(input as any);
    writer.close();
    const compressedBuffer = await new Response(cs.readable).arrayBuffer();
    bufferToEncode = new Uint8Array(compressedBuffer);
  }

  //build the binary string in chunks (much faster than one char at a time)
  let binary = "";
  const chunk = 8192;
  for (let i = 0; i < bufferToEncode.length; i += chunk) {
    binary += String.fromCharCode.apply(
      null,
      bufferToEncode.subarray(i, i + chunk) as any
    );
  }
  const base64 = btoa(binary);

  return {
    format: data.format,
    byteLength: data.byteLength,
    base64: base64,
    ...(compression ? { compression } : {}),
  };
}
