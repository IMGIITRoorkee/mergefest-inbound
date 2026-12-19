<!-- Title: say what this PR does, e.g. "Show each question's real max marks on the assessment page". It becomes the commit message, so leave out issue numbers and prefixes like "feat:". -->

Closes #

## Summary

<!-- Show the change, don't only describe it. Pick the smallest view that makes it clear:
     - a diff of a file tree, call tree or component tree, with + and - lines
     - pseudocode for new logic
     - a Mermaid diagram for data flow
     Here that could be the call tree of a viewset method, or a diff of a page's component tree.
     Then a line or two on how you did it, why this way, and anything you tried that didn't work. -->

## Evidence

<!-- Proof that it works, as a before and after, using seeded data only. Frontend: screenshots, and a screen recording for anything live (timer, waitlist, chat). Backend: the output of the command or API call you changed, and the test you added. Say which seeded user you logged in as. -->

- **Before:**
  **After:**

Tested on:

- Browser and OS:
- Python / Node version:

## Merge Danger

**Door:** <!-- "two-way" if reverting the PR undoes it cleanly. "one-way" if it's hard to undo, e.g. it adds a migration or changes stored marks, so undoing it needs a data fix. -->

**Blast Radius:** <!-- One or two words for what could break if this is wrong, e.g. "none", "chat", "marks totals", "login". -->

## Checklist

- [ ] This PR closes exactly one issue, and I'm assigned to it
- [ ] The checks in CONTRIBUTING.md pass locally: `pytest`, `ruff check .` and `ruff format .` in `backend/`, `npm run lint`, `npm test` and `npm run build` in `frontend/`
- [ ] Added or updated tests if backend behaviour changed
- [ ] I've read [CONTRIBUTING.md](https://github.com/IMGIITRoorkee/mergefest-inbound/blob/main/CONTRIBUTING.md) and filled in every section above
- [ ] Screenshots, recordings and test data use only seeded or made-up data

## AI tools used

<!-- Which tools, and for what. "None" is fine. -->
