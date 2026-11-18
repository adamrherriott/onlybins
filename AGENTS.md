<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Application structure
- Use a shared shell and React context for the Stage 1 demonstration so navigation retains temporary decisions and submissions without enabling services or persisting demo data.
- Keep demo fixtures and eligibility/upload checks in a browser-safe shared module so their rules can be tested independently.
- Use top-level content routes with route-specific head metadata; add gated account and privileged flows only in the approved backend stage.
- Recover stale route-chunk failures in the shared error boundary with a session-guarded document reload; ordinary router retries reuse the obsolete manifest and cannot repair a missing chunk.
- Discover voting uses authenticated server functions and a security-invoker unvoted queue; database uniqueness and approval checks remain authoritative across retries, tabs and direct API calls.
- Discover card motion uses compositor transforms and pointer axis-locking; advance the queue only after both the exit animation and vote save finish, returning the same card on failure.
- Binboard uses a server-only aggregate RPC and a public server function that projects only approved bin details and totals; raw votes stay private, and UTC period selection is stored in the URL.
- Public bin details use anonymous RLS-scoped SSR reads; social photo URLs recheck approval without caching or signed-URL redirects, while owner/admin-only details remain client-scoped to prevent private metadata leaks.
- Downloadable bin cards are rendered in browser canvas using CSS theme tokens and fitted text; native link sharing stays independent of image generation failures.
- Social photos are bounded, proportion-preserving JPEG renditions processed with Worker-compatible Photon WASM; detail photos and downloadable cards request the same approval-checked original.
