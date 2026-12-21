import { createFileRoute, notFound, Link } from "@tanstack/react-router";
import { getMapBins } from "@/lib/bin-map.functions";
import { buildCollections, collectionIndexable, collectionPath } from "@/lib/bin-collections";
import { categoryLabel, pageHead } from "@/lib/bins";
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
function title(c: NonNullable<ReturnType<typeof Route.useLoaderData>>) {
  return c.kind==="types"?categoryLabel(c.name):"Bins in "+c.name+(c.country?", "+c.country:"");
}
function description(c: NonNullable<ReturnType<typeof Route.useLoaderData>>) {
  return "Explore "+c.bins.length+" bin photos in the "+title(c)+" collection on OnlyBins. Meet the bins and share your own finds.";
}
function CollectionPage(){
  const c=Route.useLoaderData();
  const [limit,setLimit]=useState(24);
  return <main className="space-y-5">
    <Link to="/map" search={{}} className="underline">Back to World Bin Map</Link>
    <h1 className="text-3xl font-bold">{title(c)}</h1>
    <p>{description(c)}</p>
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
      {c.bins.slice(0,limit).map(b=><Link key={b.id} to="/bin/$id" params={{id:b.id}} className="overflow-hidden rounded-xl border">
        <img className="aspect-square w-full object-cover" loading="lazy" decoding="async" src={"/api/public/bin-photo/"+encodeURIComponent(b.id)+"?size=thumbnail"} alt={b.title+" – "+categoryLabel(b.category)}/>
        <div className="p-3"><strong>{b.title}</strong><p className="text-sm">{[b.city,b.country].filter(Boolean).join(", ")}</p></div>
      </Link>)}
    </div>
    {c.bins.length>limit&&<button type="button" className="map-action" onClick={()=>setLimit(n=>n+24)}>Show more bins</button>}
  </main>;
}
