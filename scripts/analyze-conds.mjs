// 지원조건 코드 조합 분석 (전체 수집). 실행: node scripts/analyze-conds.mjs
import fs from "node:fs";
const KEY = fs.readFileSync(process.env.LOCALAPPDATA + "/benefit-map/gov24.env", "utf8").match(/GOV24_API_KEY=(\S+)/)[1];
const all = [];
for (let p = 1; ; p++) {
  const j = await (await fetch(`https://api.odcloud.kr/api/gov24/v3/supportConditions?page=${p}&perPage=1000&serviceKey=${KEY}`)).json();
  all.push(...j.data); if (all.length >= j.totalCount || !j.data.length) break;
}
fs.writeFileSync("data/samples/_conditions_all.json", JSON.stringify(all));
const G = {
  personal: ["JA0301","JA0302","JA0303","JA0313","JA0314","JA0315","JA0316","JA0317","JA0318","JA0319","JA0320","JA0322","JA0326","JA0327","JA0328","JA0329","JA0330"],
  household: ["JA0401","JA0402","JA0403","JA0404","JA0410","JA0411","JA0412","JA0413","JA0414"],
  income: ["JA0201","JA0202","JA0203","JA0204","JA0205"],
  gender: ["JA0101","JA0102"],
};
const res = { total: all.length };
for (const [g, codes] of Object.entries(G)) {
  const none = g === "personal" ? "JA0322" : g === "household" ? "JA0410" : null;
  let empty = 0, full = 0, noneOnly = 0, noneWithOthers = 0, partialNoNone = 0; const combos = {};
  for (const d of all) {
    const f = codes.filter((c) => d[c] === "Y");
    if (!f.length) empty++; else if (f.length === codes.length) full++;
    else { if (none && f.includes(none)) (f.length === 1 ? noneOnly++ : noneWithOthers++); else partialNoNone++; const k = f.join(","); combos[k] = (combos[k] || 0) + 1; }
  }
  res[g] = { empty, full, noneOnly, noneWithOthers, partialNoNone, topPartial: Object.entries(combos).sort((a, b) => b[1] - a[1]).slice(0, 8) };
}
const ages = all.filter((d) => d.JA0110 != null || d.JA0111 != null).length;
res.ageSet = ages;
res.allEmpty = all.filter((d) => !Object.entries(d).some(([k, v]) => k.startsWith("JA") && v != null && v !== "")).length;
console.log(JSON.stringify(res, null, 1));
