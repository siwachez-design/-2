import { getStore } from "@netlify/blobs";
export const config = { path: "/api/*" };

const DEF = { venue:"โรงละครแสงเทียน", genre:"ละครเวทีทริลเลอร์ เรื่องใหม่", title:"คืนวิวาห์สีเลือด", dur:"2 ชม. 15 นาที", rate:"น 15+", dir:"ธนากร วงศ์สว่าง", cast:"พิมพ์ลดา, ภาคิน, ชัชวาล", desc:"คืนก่อนวันแต่งงาน เจ้าสาวพบว่าแขกทุกคนในงานมีความลับเกี่ยวกับเจ้าบ่าว เมื่อม่านเปิดขึ้น ทุกคำสัญญาที่เคยให้ไว้ก็เริ่มมีราคาที่ต้องจ่าย ละครสองชั่วโมงที่จะทำให้คุณไม่กล้ากะพริบตา", contact:"", poster:"", qr:"", prices:{ vvip:2000, vip:259, nf:99, rear:69 } };
const ZONE = {}; ["V1","V2"].forEach(i => ZONE[i] = "vvip");
[["A","vip"],["B","vip"],["C","nf"],["D","nf"],["E","nf"],..."FGHIJKLMNOPQR".split("").map(r=>[r,"rear"])]
  .forEach(([r,z]) => ["L","R"].forEach(s => { for (let n=1;n<=10;n++) ZONE[`${r}-${s}${n}`] = z; }));

const J = (d, s=200) => new Response(JSON.stringify(d), { status:s, headers:{ "content-type":"application/json", "cache-control":"no-store" } });
const str = (v, n) => String(v ?? "").trim().slice(0, n);

export default async (req) => {
  const p = new URL(req.url).pathname.replace(/^\/api\/?/, "");
  const slips = getStore({ name: "slips", consistency: "strong" }), seats = getStore({ name: "seats", consistency: "strong" }), site = getStore({ name: "site", consistency: "strong" });
  const getCfg = async () => { const s = (await site.get("cfg", { type:"json" })) || {}; return { ...DEF, ...s, prices:{ ...DEF.prices, ...(s.prices||{}) } }; };
  const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
  const listIds = async () => (await seats.list()).blobs.map(b => b.key);

  async function make(ids, name, paid, slip) {
    if (!Array.isArray(ids) || !ids.length || ids.length > 10 || !ids.every(i => ZONE[i])) return J({ error:"bad_seats" }, 400);
    if (new Set(ids).size !== ids.length) return J({ error:"bad_seats" }, 400);
    name = str(name, 40); if (!name) return J({ error:"no_name" }, 400);
    if (!paid && !(typeof slip === "string" && slip.startsWith("data:image/") && slip.length < 500000)) return J({ error:"no_slip" }, 400);
    const c = await getCfg(), code = Array.from(crypto.getRandomValues(new Uint8Array(6)), b => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[b % 31]).join("");
    const made = [];
    for (const id of ids) {
      const r = await seats.setJSON(id, { name, code, t:Date.now(), amt:+c.prices[ZONE[id]] || 0, paid:!!paid, slip:!paid }, { onlyIfNew:true });
      if (!r.modified) { for (const m of made) await seats.delete(m); return J({ error:"taken", seat:id }, 409); }
      made.push(id);
    }
    if (!paid) await slips.set(code, slip);
    return J({ code, seats:ids });
  }

  if (p === "state") return J({ cfg: await getCfg(), booked: Object.fromEntries((await listIds()).map(i => [i, 1])) });
  if (p === "book" && req.method === "POST") return make(body.seats, body.name, false, body.slip);
  if (p === "lookup") {
    const code = str(new URL(req.url).searchParams.get("code"), 10).toUpperCase(), out = [];
    for (const id of await listIds()) { const b = await seats.get(id, { type:"json" }); if (b && b.code === code) out.push({ seat:id, name:b.name, amt:b.amt, paid:b.paid }); }
    return J({ found: out });
  }

  if (p.startsWith("admin")) {
    const pin = process.env.ADMIN_PIN;
    if (!pin || req.headers.get("x-admin") !== pin) return J({ error:"unauthorized" }, 401);
    if (p === "admin/list") {
      const b = {}; for (const id of await listIds()) b[id] = await seats.get(id, { type:"json" });
      return J({ cfg: await getCfg(), bookings: b });
    }
    if (p === "admin/config") {
      const c = body.cfg || {}, n = { prices:{} };
      ["venue","genre","title","dur","rate","dir","cast","contact"].forEach(k => n[k] = str(c[k], 120));
      n.desc = str(c.desc, 1200);
      ["vvip","vip","nf","rear"].forEach(k => n.prices[k] = Math.max(0, +c.prices?.[k] || 0));
      const img = (v, max) => typeof v === "string" && v.startsWith("data:image/") && v.length < max ? v : "";
      n.poster = img(c.poster, 600000); n.qr = img(c.qr, 400000);
      await site.setJSON("cfg", n); return J({ ok:true });
    }
    if (p === "admin/cancel") {
      if (body.code) { const code = str(body.code, 10); for (const id of await listIds()) { const b = await seats.get(id, { type:"json" }); if (b && b.code === code) await seats.delete(id); } await slips.delete(code); }
      else if (ZONE[body.seat]) await seats.delete(body.seat);
      return J({ ok:true });
    }
    if (p === "admin/slip") return J({ slip: await slips.get(str(new URL(req.url).searchParams.get("code"), 10)) });
    if (p === "admin/add") return make(body.seats, body.name, true, null);
    if (p === "admin/paid") { const b = ZONE[body.seat] && await seats.get(body.seat, { type:"json" }); if (b) await seats.setJSON(body.seat, { ...b, paid:!!body.paid }); return J({ ok:true }); }
  }
  return J({ error:"not_found" }, 404);
};
