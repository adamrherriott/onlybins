import { createFileRoute, notFound, Link } from "@tanstack/react-router";
import { BinProfileLink } from "@/components/bin-profile-link";
import { getMapBins } from "@/lib/bin-map.functions";
import { buildCollections, collectionIndexable, collectionPath, type BinCollection } from "@/lib/bin-collections";
import { categoryLabel, pageHead } from "@/lib/bins";
import { ArrowLeft, ChevronDown, MapPin } from "lucide-react";
import { useState } from "react";
export const Route = createFileRoute("/collections/$kind/$slug")({
  loader: async ({params})=>{
    const collection = buildCollections(await getMapBins()).find(c=>c.kind===params.kind&&c.slug===params.slug);
    if(!collection) throw notFound();
    return collection;
  },
  head: ({loaderData:c})=>c?pageHead(title(c),description(c),{path:collectionPath(c),noindex:!collectionIndexable(c)}):pageHead("Collection unavailable","This collection is not available.",{noindex:true}),
  component: CollectionPage,
});
function title(c: BinCollection) {
  return c.kind==="types"?categoryLabel(c.name)+" bin photos":"Bins in "+c.name+(c.country?", "+c.country:"");
}
function description(c: BinCollection) {
  const count = c.bins.length+" "+(c.bins.length===1?"photo":"photos");
  return c.kind==="types"
    ? "Discover "+count+" in the "+categoryLabel(c.name)+" collection on OnlyBins. Browse community finds and share your own bin photos."
    : "Explore "+count+" of bins in "+c.name+(c.country?", "+c.country:"")+". Discover local bin spotting finds and share your own on OnlyBins.";
}
function CollectionPage(){
  const c=Route.useLoaderData();
  return <CollectionGallery key={c.kind+":"+c.slug} c={c}/>;
}
function CollectionGallery({c}:{c:BinCollection}){
  const [limit,setLimit]=useState(24);
  return <section className="min-w-0 space-y-4" aria-label="Bin collection">
    <Link to="/map" search={{}} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline"><ArrowLeft size={18} aria-hidden="true"/> World Bin Map</Link>
    <header className="space-y-1"><h1 className="break-words text-2xl font-bold sm:text-3xl">{title(c)}</h1><p className="text-sm text-muted-foreground">{c.bins.length} {c.bins.length===1?"bin":"bins"} · Ready to mingle</p><p className="text-sm text-muted-foreground">{description(c)}</p></header>
    <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-3">
      {c.bins.slice(0,limit).map(b=><BinProfileLink key={b.id} to="/bin/$id" params={{id:b.id}} source="collection-gallery" className="min-w-0 overflow-hidden rounded-xl border bg-card focus-visible:outline-2 focus-visible:outline-offset-2">
        <img className="aspect-square w-full bg-muted object-cover" loading="lazy" decoding="async" src={"/api/public/bin-photo/"+encodeURIComponent(b.id)+"?size=thumbnail"} alt={b.title+" – "+categoryLabel(b.category)}/>
        <div className="space-y-1 p-2 sm:p-3"><strong className="block break-words text-sm leading-snug">{b.title}</strong><p className="flex items-start gap-1 break-words text-xs text-muted-foreground"><MapPin size={13} className="mt-0.5 shrink-0" aria-hidden="true"/><span className="min-w-0">{[b.city,b.country].filter(Boolean).join(", ")}</span></p></div>
      </BinProfileLink>)}
    </div>
    {c.bins.length>limit&&<button type="button" className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border font-semibold" onClick={()=>setLimit(n=>n+24)}>Show more bins <ChevronDown size={17} aria-hidden="true"/></button>}
  </section>;
}
