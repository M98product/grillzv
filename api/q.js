// Quorum site API — profiles (username, photo, referrals) and admin XP edits, kept in the site's database.
// Nothing here costs gas: users prove who they are by signing a message with their wallet.
// Storage: Upstash Redis connected to the Vercel project (KV_REST_API_URL / KV_REST_API_TOKEN).
const { verifyMessage, sha256, toUtf8Bytes, isAddress } = require("ethers");
const crypto = require("crypto");

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || "";
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || "";
const ADMIN = (process.env.QUORUM_ADMIN || "0x1b1Ba8EcC63e53FD7890580891784e3eCEadcC14").toLowerCase();
const NAME_RE = /^[a-z0-9_]{3,16}$/;

async function redis(cmds) {
  const r = await fetch(URL_ + "/pipeline", { method: "POST", headers: { Authorization: "Bearer " + TOKEN, "Content-Type": "application/json" }, body: JSON.stringify(cmds) });
  if (!r.ok) throw new Error("storage " + r.status);
  return (await r.json()).map((x) => { if (x.error) throw new Error(x.error); return x.result; });
}
const toObj = (arr) => { const o = {}; for (let i = 0; i + 1 < (arr || []).length; i += 2) o[arr[i]] = arr[i + 1]; return o; };
const pub = (a, o) => ({ addr: a, name: o.name || "", referrer: o.ref || "", refs: Number(o.refs || 0), bonus: Number(o.bonus || 0), boost: Number(o.boost || 0), pv: o.pv || "", joined: Number(o.joined || 0) });
const lower = (a) => String(a || "").toLowerCase();

// One free signature opens a 30-day session for that wallet, so later profile edits need no wallet pop-up.
const SECRET = () => crypto.createHash("sha256").update("quorum-session:" + TOKEN).digest();
const mkToken = (addr) => { const exp = Math.floor(Date.now() / 1000) + 30 * 86400, body = addr + "." + exp; return body + "." + crypto.createHmac("sha256", SECRET()).update(body).digest("hex"); };
function readToken(tok) {
  const [addr, exp, mac] = String(tok || "").split(".");
  if (!addr || !exp || !mac || Number(exp) < Date.now() / 1000) return "";
  const good = crypto.createHmac("sha256", SECRET()).update(addr + "." + exp).digest("hex");
  return mac.length === good.length && crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(good)) ? addr : "";
}
function signer(body, prefix) {
  const { data, ts, sig } = body || {};
  if (body && body.token) { const who = readToken(body.token); if (!who) throw new Error("session expired"); return { who, d: JSON.parse(data) }; }
  if (typeof data !== "string" || !sig || !ts) throw new Error("bad request");
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 600) throw new Error("This signature has expired. Try again.");
  const msg = `${prefix}\nTime: ${ts}\nData: ${sha256(toUtf8Bytes(data))}`;
  return { who: verifyMessage(msg, sig).toLowerCase(), d: JSON.parse(data) };
}
async function setName(addr, name, cur) {
  if (name === (cur.name || "")) return [];
  const cmds = [];
  if (name) {
    if (!NAME_RE.test(name)) throw new Error("Username: 3 to 16 characters, a-z, 0-9 or _");
    const [owner] = await redis([["GET", "n:" + name]]);
    if (owner && owner !== addr) throw new Error("This username is taken.");
    cmds.push(["SET", "n:" + name, addr]);
  }
  if (cur.name) cmds.push(["DEL", "n:" + cur.name]);
  cmds.push(["HSET", "p:" + addr, "name", name]);
  return cmds;
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  try {
    const q = req.query || {}, op = q.op || (req.body && req.body.op);
    if (!URL_ || !TOKEN) return res.status(200).json({ on: false });
    if (req.method === "GET") {
      if (op === "status") { const [n] = await redis([["SCARD", "all"]]); return res.json({ on: true, admin: ADMIN, count: Number(n || 0) }); }
      if (op === "get") {
        const list = String(q.a || "").split(",").map(lower).filter((a) => isAddress(a)).slice(0, 100);
        const out = list.length ? await redis(list.map((a) => ["HGETALL", "p:" + a])) : [];
        return res.json({ profiles: list.map((a, i) => { const o = toObj(out[i]); delete o.pfp; return pub(a, o); }) });
      }
      if (op === "all") {
        const [all] = await redis([["SMEMBERS", "all"]]); const list = (all || []).slice(0, 2000);
        const out = list.length ? await redis(list.map((a) => ["HMGET", "p:" + a, "name", "ref", "refs", "bonus", "boost", "pv", "joined"])) : [];
        return res.json({ profiles: list.map((a, i) => { const [name, ref, refs, bonus, boost, pv, joined] = out[i] || []; return pub(a, { name, ref, refs, bonus, boost, pv, joined }); }) });
      }
      if (op === "kols") { const [h] = await redis([["HGETALL", "kols"]]); const o = toObj(h); return res.json({ kols: Object.keys(o).map((a) => ({ addr: a, label: o[a] })) }); }
      if (op === "name") { const [a] = await redis([["GET", "n:" + String(q.n || "").toLowerCase()]]); return res.json({ addr: a || "" }); }
      if (op === "refs") { const [m] = await redis([["SMEMBERS", "r:" + lower(q.a)]]); return res.json({ refs: m || [] }); }
      if (op === "pfp") {
        const [b64] = await redis([["HGET", "p:" + lower(q.a), "pfp"]]);
        if (!b64) return res.status(404).end();
        const buf = Buffer.from(b64, "base64");
        res.setHeader("Content-Type", buf[0] === 0x89 ? "image/png" : buf[0] === 0xff ? "image/jpeg" : "image/webp");
        res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        return res.end(buf);
      }
      return res.status(400).json({ error: "unknown op" });
    }
    if (req.method !== "POST") return res.status(405).end();
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
    if (op === "login") {
      const { ts, sig } = body || {};
      if (!sig || Math.abs(Date.now() / 1000 - Number(ts)) > 600) throw new Error("This signature has expired. Try again.");
      const who = verifyMessage(`Quorum: sign in (free, no transaction)\nTime: ${ts}`, sig).toLowerCase();
      return res.json({ token: mkToken(who), addr: who });
    }
    if (op === "set") {
      const { who, d } = signer(body, "Quorum: update my profile");
      const addr = who, [raw] = await redis([["HGETALL", "p:" + addr]]), cur = toObj(raw), cmds = [["SADD", "all", addr]];
      if (!cur.joined) cmds.push(["HSET", "p:" + addr, "joined", String(Math.floor(Date.now() / 1000))]);
      if (typeof d.name === "string") cmds.push(...(await setName(addr, d.name.trim(), cur)));
      if (typeof d.pfp === "string") {
        if (d.pfp.length > 14000) throw new Error("Picture too large.");
        if (d.pfp && !/^[A-Za-z0-9+/=]+$/.test(d.pfp)) throw new Error("Bad picture.");
        cmds.push(d.pfp ? ["HSET", "p:" + addr, "pfp", d.pfp, "pv", String(Date.now())] : ["HDEL", "p:" + addr, "pfp", "pv"]);
      }
      const ref = lower(d.ref);
      if (ref && isAddress(ref) && ref !== addr && !cur.ref) {
        const [rr] = await redis([["HGET", "p:" + ref, "ref"]]);
        if (rr !== addr) cmds.push(["HSET", "p:" + addr, "ref", ref], ["HINCRBY", "p:" + ref, "refs", 1], ["SADD", "r:" + ref, addr], ["SADD", "all", ref]);
      }
      await redis(cmds);
      return res.json({ ok: true });
    }
    if (op === "admin") {
      const { who, d } = signer(body, "Quorum admin action");
      if (who !== ADMIN) return res.status(403).json({ error: "Only the admin wallet can do this." });
      const t = lower(d.target); if (!isAddress(t)) throw new Error("bad target");
      const [raw] = await redis([["HGETALL", "p:" + t]]), cur = toObj(raw), cmds = [["SADD", "all", t]];
      if (typeof d.name === "string") cmds.push(...(await setName(t, d.name.trim(), cur)));
      if (Number.isFinite(d.addBonus)) cmds.push(["HINCRBY", "p:" + t, "bonus", Math.max(0, Math.floor(d.addBonus))]);
      if (Number.isFinite(d.bonus)) cmds.push(["HSET", "p:" + t, "bonus", String(Math.max(0, Math.floor(d.bonus)))]);
      if (Number.isFinite(d.boost)) cmds.push(["HSET", "p:" + t, "boost", String(Math.min(1000, Math.max(0, Math.floor(d.boost))))]);
      if (d.rmPfp) cmds.push(["HDEL", "p:" + t, "pfp", "pv"]);
      if (d.kol === true) cmds.push(["HSET", "kols", t, String(d.kolLabel || "").slice(0, 24)]);
      if (d.kol === false) cmds.push(["HDEL", "kols", t]);
      await redis(cmds);
      return res.json({ ok: true });
    }
    return res.status(400).json({ error: "unknown op" });
  } catch (e) {
    return res.status(400).json({ error: String((e && e.message) || e).slice(0, 200) });
  }
};
