/**
 * Deterministic JSON canonicalization — the signing contract.
 *
 * THE LOAD-BEARING INVARIANT: the CLI signer, the CI
 * validator and the in-browser verify form must all turn a badge into the
 * EXACT SAME bytes, or Ed25519 signatures will not verify across surfaces.
 *
 * This module is intentionally PURE (no `node:*` imports) so it ships in the
 * browser bundle unchanged via the `@openauthcert/core/browser` subpath.
 * Both Node and the browser feed the returned string through UTF-8 encoding
 * (`Buffer.from(str, "utf8")` / `new TextEncoder().encode(str)`), which
 * produce identical bytes.
 *
 * Rules:
 *  - Object keys sorted with the default `Array.prototype.sort` (UTF-16
 *    code-unit order) — NOT `localeCompare`, which is locale dependent.
 *  - Arrays preserve their order.
 *  - Primitives via standard `JSON.stringify` (raw UTF-8, no \uXXXX escaping).
 *  - The `digital_signature` field is excluded from the signed body.
 */

export function canonicalize(value: unknown): string {
  if (typeof value === "number" && !Number.isFinite(value)) {
    // JSON.stringify would silently emit "null"; a badge built with NaN or
    // Infinity must fail LOUDLY before it signs bytes nobody can round-trip.
    throw new TypeError(`cannot canonicalize non-finite number: ${value}`);
  }
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  // Match JSON.stringify: objects exposing toJSON (Date above all) serialize
  // through it. Without this, a programmatically built badge holding a Date
  // would SIGN "{}" but PERSIST the ISO string — valid in memory, broken on
  // disk.
  const withToJSON = value as { toJSON?: (key?: string) => unknown };
  if (typeof withToJSON.toJSON === "function") {
    return canonicalize(withToJSON.toJSON());
  }
  if (Array.isArray(value)) {
    // Match JSON.stringify: an undefined array element serializes as null.
    return `[${value
      .map((item) => (item === undefined ? "null" : canonicalize(item)))
      .join(",")}]`;
  }
  const obj = value as Record<string, unknown>;
  // Match JSON.stringify: keys whose value is undefined are omitted entirely,
  // so a programmatically built badge canonicalizes to parseable JSON that
  // any compliant parser (and re-serializer) can reproduce byte-for-byte.
  const keys = Object.keys(obj)
    .filter((key) => obj[key] !== undefined)
    .sort();
  const entries = keys.map(
    (key) => `${JSON.stringify(key)}:${canonicalize(obj[key])}`,
  );
  return `{${entries.join(",")}}`;
}

/**
 * The canonical string that is actually signed/verified: the badge with its
 * `digital_signature` field removed, canonicalized.
 */
export function canonicalBytesInput(badge: object): string {
  const { digital_signature: _signature, ...body } = badge as Record<
    string,
    unknown
  >;
  return canonicalize(body);
}

/**
 * Reject raw JSON documents containing duplicate object keys.
 *
 * JSON.parse is last-key-wins, so all first-party surfaces agree with each
 * other — but a hand-edited badge like {"status":"certified",…,"status":
 * "revoked"} would VERIFY here (the signature covers the last-wins reading)
 * while any first-wins parser, or a human reading the top of the file, sees
 * the other value. Documents with duplicate keys are invalid and MUST be
 * rejected before verification.
 *
 * Pure string scan (no node imports): walks the token stream tracking one
 * key-set per object depth.
 */
export function findDuplicateJsonKey(raw: string): string | null {
  const stack: Array<Set<string> | null> = [];
  let i = 0;
  const n = raw.length;
  let pendingKey: string | null = null; // set when a string could be a key
  let expectKey = false;
  while (i < n) {
    const ch = raw[i];
    if (ch === "{") {
      stack.push(new Set());
      expectKey = true;
      i++;
    } else if (ch === "[") {
      stack.push(null);
      expectKey = false;
      i++;
    } else if (ch === "}" || ch === "]") {
      stack.pop();
      expectKey = false;
      i++;
    } else if (ch === ",") {
      expectKey = stack.length > 0 && stack[stack.length - 1] !== null;
      i++;
    } else if (ch === '"') {
      // Scan the string literal, then DECODE it: "status" and "status"
      // are the same key to JSON.parse and must collide here too.
      const start = i;
      let j = i + 1;
      while (j < n) {
        const c = raw[j];
        if (c === "\\") {
          j += 2;
        } else if (c === '"') {
          break;
        } else {
          j++;
        }
      }
      if (expectKey) {
        const lit = raw.slice(start, j + 1);
        try {
          pendingKey = JSON.parse(lit) as string;
        } catch {
          pendingKey = lit; // malformed literal: whole doc fails parse anyway
        }
      }
      i = j + 1;
      // Peek: is this string a key (followed by ':')?
      let k = i;
      while (k < n && /\s/.test(raw[k] ?? "")) k++;
      if (pendingKey !== null && raw[k] === ":") {
        const keys = stack[stack.length - 1];
        if (keys) {
          if (keys.has(pendingKey)) return pendingKey;
          keys.add(pendingKey);
        }
      }
      pendingKey = null;
      expectKey = false;
    } else {
      i++;
    }
  }
  return null;
}
