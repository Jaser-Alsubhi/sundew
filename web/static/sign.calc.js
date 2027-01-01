// The signing room's arithmetic: packing an agreement into a link, and proving that nothing in it moved. No page code here.
// Each signer's browser makes a key pair. The private half signs the words, the name, the time and everything signed before, so a later change to any of them shows.
const Sign = (() => {
  const text = new TextEncoder(), C = globalThis.crypto.subtle, KIND = { name: "ECDSA", namedCurve: "P-256" }, HOW = { name: "ECDSA", hash: "SHA-256" };
  const to64 = (bytes) => { let s = ""; for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
  const from64 = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
  const pack = async (room) => to64(await through(text.encode(JSON.stringify(room)), new CompressionStream("deflate-raw")));
  const unpack = async (s) => JSON.parse(new TextDecoder().decode(await through(from64(s), new DecompressionStream("deflate-raw"))));
  const print = async (words) => [...new Uint8Array(await C.digest("SHA-256", text.encode(words)))].map((b) => b.toString(16).padStart(2, "0")).join("");
  // What one signature covers: the whole text, both names, and every signature before it.
  const covers = (room, n) => text.encode(JSON.stringify([room.text, room.names, room.signed.slice(0, n), [room.signed[n].name, room.signed[n].at, room.signed[n].ink, room.signed[n].key]]));
  async function sign(room, { name, ink, at }) {
    const pair = await C.generateKey(KIND, false, ["sign", "verify"]), mine = { name, at, ink, key: to64(await C.exportKey("raw", pair.publicKey)) };
    const next = { ...room, signed: [...room.signed, mine] };
    mine.seal = to64(await C.sign(HOW, pair.privateKey, covers(next, next.signed.length - 1)));
    return next;
  }
  async function check(room) {
    if (!room || typeof room.text !== "string" || !Array.isArray(room.signed) || !Array.isArray(room.names) || room.signed.length > 2) return false;
    for (let n = 0; n < room.signed.length; n++) {
      try {
        const key = await C.importKey("raw", from64(room.signed[n].key), KIND, false, ["verify"]);
        if (!(await C.verify(HOW, key, from64(room.signed[n].seal), covers(room, n)))) return false;
      } catch { return false; }
    }
    return true;
  }
  return { pack, unpack, print, sign, check };
})();
if (typeof module !== "undefined") module.exports = Sign;
