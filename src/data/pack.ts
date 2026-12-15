// Big JSON (3D models) is stored gzipped and base64-encoded: about 10× smaller.

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const res = new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream))
  return new Uint8Array(await res.arrayBuffer())
}

export async function pack(value: unknown): Promise<string> {
  const gz = await pipe(new TextEncoder().encode(JSON.stringify(value)), new CompressionStream('gzip'))
  let bin = ''
  for (let i = 0; i < gz.length; i += 0x8000) bin += String.fromCharCode(...gz.subarray(i, i + 0x8000))
  return btoa(bin)
}

export async function unpack<T>(b64: string): Promise<T> {
  const bin = atob(b64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  const raw = await pipe(bytes, new DecompressionStream('gzip'))
  return JSON.parse(new TextDecoder().decode(raw)) as T
}
