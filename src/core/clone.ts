/** State is plain JSON data, so a JSON round trip is a safe deep clone in every runtime we target. */
export function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}
