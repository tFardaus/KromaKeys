/** Image storage (design.md D10). Keys look like "products/<productId>/<random>.webp". */
export interface StorageDriver {
  put(key: string, body: Buffer, contentType: string): Promise<{ url: string }>;
  delete(key: string): Promise<void>;
}

/** Storage keys are generated server-side; reject anything that could escape the bucket root. */
export function assertSafeKey(key: string): void {
  if (!/^[a-z0-9][a-z0-9/_-]*\.(webp|avif|jpg|jpeg|png)$/i.test(key) || key.includes("..")) {
    throw new Error(`Unsafe storage key: ${key}`);
  }
}
