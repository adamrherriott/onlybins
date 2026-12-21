import { describe,it,expect } from "vitest";
import { buildCollections,collectionIndexable,collectionPath } from "@/lib/bin-collections";
const bin=(id:string,country="UK",city="London",category="recycling")=>({id,title:id,country,city,category});
describe("bin collections",()=>{
 it("groups country aliases and separates same-named cities across countries",()=>{
  const groups=buildCollections([bin("1"),bin("2","United Kingdom"),bin("3","Canada")]);
  expect(groups.find(c=>c.kind==="countries"&&c.slug==="gb")?.bins.length).toBe(2);
  expect(groups.filter(c=>c.kind==="cities").length).toBe(2);
 });
 it("applies minimum indexing thresholds and stable paths",()=>{
  const groups=buildCollections([bin("1"),bin("2"),bin("3")]);
  const country=groups.find(c=>c.kind==="countries")!;
  expect(collectionIndexable(country)).toBe(true);
  expect(collectionPath(country)).toBe("/collections/countries/gb");
  expect(groups.filter(c=>c.kind!=="countries").every(c=>!collectionIndexable(c))).toBe(true);
 });
 it("deduplicates bins and retains categories without a recognised location",()=>{
  const b=bin("1","Unknown");
  const groups=buildCollections([b,b]);
  expect(groups).toHaveLength(1);
  expect(groups[0]?.bins.length).toBe(1);
 });
});
