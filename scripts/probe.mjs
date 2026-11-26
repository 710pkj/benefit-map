// 행안부 API 응답 샘플을 받아 값 분포를 확인한다. 실행: node scripts/probe.mjs
import fs from "node:fs";
const env = fs.readFileSync(process.env.LOCALAPPDATA + "/benefit-map/gov24.env", "utf8");
const KEY = env.match(/GOV24_API_KEY=(\S+)/)[1]; // Encoding 형태 그대로 query에 넣는다
const get = async (ep, page, perPage) => {
  const r = await fetch(`https://api.odcloud.kr/api/gov24/v3/${ep}?page=${page}&perPage=${perPage}&serviceKey=${KEY}`);
  if (!r.ok) throw new Error(`${ep} ${r.status} ${await r.text()}`);
  return r.json();
};
const out = {};
for (const ep of ["serviceList", "serviceDetail", "supportConditions"]) {
  const t0 = Date.now();
  const j = await get(ep, 1, 1000);
  out[ep] = { totalCount: j.totalCount, currentCount: j.currentCount, ms: Date.now() - t0 };
  fs.writeFileSync(`data/samples/${ep}.json`, JSON.stringify(j.data.slice(0, 30), null, 2));
  if (ep === "serviceList") {
    const count = (f) => Object.entries(j.data.reduce((m, d) => ((m[d[f]] = (m[d[f]] || 0) + 1), m), {})).sort((a, b) => b[1] - a[1]).slice(0, 15);
    out.dist = { 사용자구분: count("사용자구분"), 소관기관유형: count("소관기관유형"), 서비스분야: count("서비스분야"), 신청기한유형: count("신청기한유형"), 지원유형: count("지원유형") };
    out.orgNames = [...new Set(j.data.map((d) => d.소관기관명))].slice(0, 40);
    out.deadlines = j.data.map((d) => d.신청기한).filter(Boolean).slice(0, 25);
  }
  if (ep === "supportConditions") {
    const vals = {}; for (const d of j.data) for (const [k, v] of Object.entries(d)) if (k.startsWith("JA")) { vals[k] ??= {}; vals[k][String(v)] = (vals[k][String(v)] || 0) + 1; }
    out.condValues = vals;
    out.condKeysNonJA = Object.keys(j.data[0]).filter((k) => !k.startsWith("JA"));
  }
  if (ep === "serviceDetail") out.detailKeys = Object.keys(j.data[0]);
}
console.log(JSON.stringify(out, null, 1));
