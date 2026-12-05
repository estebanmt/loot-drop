/** A fixed-size set of small integers (catalogue game indexes), for fast category intersections. */
export class Bitset {
  readonly words: Uint32Array;

  constructor(
    readonly size: number,
    words?: Uint32Array,
  ) {
    this.words = words ?? new Uint32Array(Math.ceil(size / 32));
  }

  static of(size: number, indexes: Iterable<number>): Bitset {
    const set = new Bitset(size);
    for (const i of indexes) set.add(i);
    return set;
  }

  add(i: number): void {
    this.words[i >>> 5] |= 1 << (i & 31);
  }

  has(i: number): boolean {
    return (this.words[i >>> 5] & (1 << (i & 31))) !== 0;
  }

  count(): number {
    let n = 0;
    for (const w of this.words) n += popcount(w);
    return n;
  }

  and(other: Bitset): Bitset {
    const out = new Uint32Array(this.words.length);
    for (let i = 0; i < out.length; i++) out[i] = this.words[i] & other.words[i];
    return new Bitset(this.size, out);
  }

  /** Size of the intersection, without allocating it. */
  andCount(other: Bitset): number {
    let n = 0;
    for (let i = 0; i < this.words.length; i++) n += popcount(this.words[i] & other.words[i]);
    return n;
  }

  /** Indexes in the set, ascending. */
  *[Symbol.iterator](): IterableIterator<number> {
    for (let w = 0; w < this.words.length; w++) {
      let word = this.words[w];
      while (word !== 0) {
        const bit = 31 - Math.clz32(word & -word);
        yield w * 32 + bit;
        word &= word - 1;
      }
    }
  }

  /** A stable fingerprint of the members, for exact-duplicate detection. */
  fingerprint(): string {
    let h1 = 0x811c9dc5;
    let h2 = 0;
    for (let i = 0; i < this.words.length; i++) {
      const w = this.words[i];
      if (w === 0) continue;
      h1 = Math.imul(h1 ^ w ^ i, 0x01000193);
      h2 = (h2 + Math.imul(w, i + 1)) | 0;
    }
    return `${(h1 >>> 0).toString(36)}.${(h2 >>> 0).toString(36)}`;
  }
}

function popcount(x: number): number {
  x -= (x >>> 1) & 0x55555555;
  x = (x & 0x33333333) + ((x >>> 2) & 0x33333333);
  return (Math.imul((x + (x >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24);
}
