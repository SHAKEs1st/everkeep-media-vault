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
- Store named albums and photo memberships in separate owner-scoped tables; membership deletion must not delete media, so photos can belong to multiple albums safely.
