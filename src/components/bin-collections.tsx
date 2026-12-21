import { useState } from "react";
import { buildCollections, collectionKinds, collectionPath, type CollectionKind } from "@/lib/bin-collections";
import { normalisePlace, type MapBin } from "@/lib/map-places";
import { categoryLabel } from "@/lib/bins";
export function CollectionBrowser({bins}: {bins: MapBin[]}) {
  const [kind,setKind] = useState<CollectionKind>("countries");
  const [query,setQuery] = useState("");
  const [sort,setSort] = useState("count");
  const [page,setPage] = useState(1);
  const rows = buildCollections(bins).filter(c=>c.kind===kind).map(c=>({...c,label:c.kind==="types"?categoryLabel(c.name):c.name})).filter(c=>normalisePlace(c.label+" "+(c.country??"")).includes(normalisePlace(query)));
  if(sort==="name") rows.sort((a,b)=>a.label.localeCompare(b.label,"en-GB"));
  return <section className="map-paper place-list" aria-label="Explore bin collections">
    <h2 className="text-xl font-bold">Explore the world of bins</h2>
    <div className="flex flex-wrap gap-2" aria-label="Collection types">
      {collectionKinds.map(k=><button key={k} type="button" aria-pressed={kind===k} className={"rounded-full px-3 py-2 text-sm border "+(kind===k?"bg-primary text-primary-foreground":"")} onClick={()=>{setKind(k);setQuery("");setPage(1)}}>{k==="types"?"Bin types":k==="cities"?"Cities":"Countries"}</button>)}
    </div>
    <div className="flex flex-wrap gap-2">
      <input className="min-w-0 flex-1 rounded-lg border bg-background p-2" aria-label="Search collections" placeholder="Find a collection…" value={query} onChange={e=>{setQuery(e.target.value);setPage(1)}}/>
      <select className="rounded-lg border bg-background p-2" aria-label="Sort collections" value={sort} onChange={e=>{setSort(e.target.value);setPage(1)}}><option value="count">Most bins</option><option value="name">A–Z</option></select>
    </div>
    <div className="place-results">
      {rows.slice(0,page*12).map(c=><a className="place-row" key={c.slug} href={collectionPath(c)}><span className="place-copy"><strong>{c.label}</strong>{c.country&&<small>{c.country}</small>}</span><span className="place-total">{c.bins.length} {c.bins.length===1?"bin":"bins"}</span></a>)}
      {!rows.length&&<p className="map-empty">No matches yet. Try another search.</p>}
    </div>
    {rows.length>page*12&&<button type="button" className="map-action" onClick={()=>setPage(p=>p+1)}>Show more</button>}
  </section>;
}
