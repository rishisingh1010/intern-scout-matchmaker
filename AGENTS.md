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
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## InternMatch AI architecture
- Keep the shared workspace shell and in-memory student profile provider around the root Outlet so profile edits survive navigation without implying persistent storage.
- Keep search DTO validation, profile rules, and filters in src/lib/internships.ts; render only validated provider listings, never seeded internship/company records.
- Keep TinyFish fetches and secrets in tinyfish.server.ts, expose app RPCs in tinyfish.functions.ts, and poll from the frontend between requests to avoid long-lived server invocations.
- Require an expiring signed job capability before polling TinyFish; never expose account run history, raw provider errors, or credentials to visitors.
- Return only allowlisted actionable search errors and log HTTP/job status without provider bodies or tokens, so failures remain diagnosable without leaking secrets.
- Start automatic search mutations only when router navigation is idle, so navigation does not detach their pending result observer.
- Keep the abortable search lifecycle and exponential polling in internship-search.ts; start one TinyFish job per attempt, return completed results immediately, and keep the timeout retryable.
- Store results filters in validated URL search parameters so navigation and shared links retain their selections.
- Keep typography, surfaces, accents, gradients, and shadows in semantic tokens in src/styles.css; load the shared font in the root head so all workspace pages stay consistent across palette changes.
