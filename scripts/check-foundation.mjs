import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (name) => readFileSync(new URL("../" + name, import.meta.url), "utf8");
const en = JSON.parse(read("src/messages/en.json"));
const ar = JSON.parse(read("src/messages/ar.json"));
const sections = JSON.parse(read("src/features/admin/sections.ts").match(/adminSections = (\[[\s\S]*?\]) as const/)[1]);
const navigation = read("src/layout/app-layout/sidebar/data.tsx");
for (const section of sections) {
  assert.ok(en.sidebar.items[section], section + " missing English");
  assert.ok(ar.sidebar.items[section], section + " missing Arabic");
  assert.ok(navigation.includes('path: "/' + section + '"'), section + " missing navigation");
}
assert.equal(new Set(sections).size, sections.length);
for (const color of ["#030957", "#FFFFFF", "#F3F4F6", "#6B7280", "#FFB900"]) assert.ok(read("src/app/globals.css").includes(color));
assert.ok(read("src/app/[locale]/(admin)/lab/layout.tsx").includes('NODE_ENV !== "development"'));
assert.equal(JSON.parse(read("package.json")).name, "az-admin");
assert.equal(JSON.parse(read("package-lock.json")).packages[""].name, "az-admin");
assert.ok(!read("src/app/[locale]/(admin)/page.tsx").includes("Ecommerce"));
console.log("Foundation checks passed:", sections.length, "sections, translations, identity, lab gate, package metadata");
