<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Use the generated Lovable Cloud auth helper for managed Google sign-in, with a public same-origin return URL; direct provider requests use a different callback and can be rejected by Google.
- Store favorites in user-scoped media_likes rows, not on media or in browser storage, so likes remain private and persist across devices.
- Store albums and media memberships separately with media_id unique; moving membership changes the album without deleting media.
- Route lifecycle, locked-folder and sharing actions through authenticated server functions; keep unlock tokens ephemeral and validate them server-side.
- Share a Vault navigation and media workspace across library, trash, recovery and locked pages to keep lifecycle controls consistent.
- Load reflect-metadata from the server entry before passkey server libraries, because their certificate dependencies require it at runtime.
- Wrap the TanStack server entry in a lazy import and normalize generic 500 responses so production SSR failures are logged and recoverable.
