/** Same as java.lang.String.hashCode(). */
export function javaStringHash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return h;
}

/** HashMap.hash(): h ^ (h >>> 16). */
export const spread = (h: number): number => (h ^ (h >>> 16)) | 0;
