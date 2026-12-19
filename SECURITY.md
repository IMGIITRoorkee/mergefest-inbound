# Security

Inbound holds real students' names, phone numbers, CGs and marks when IMG runs it.
If you find a way to see or change data you shouldn't, please tell us privately.

## Reporting a problem

Use GitHub's private form: [report a vulnerability](https://github.com/IMGIITRoorkee/mergefest-inbound/security/advisories/new).
Only the maintainers can see it.
A maintainer will reply there, and credit you when the fix is out unless you'd rather not be named.

Please don't open a public issue or pull request for it, and don't post it in chat groups, until it's fixed.

Include:

- what someone could do, and which year of user they'd need to be (or logged out)
- the steps or requests that show it, on your laptop with `manage.py seed` data
- the commit you tested

## What to test against

Test only on your own laptop, with the seeded data or data you make up.
Never try it on a server IMG runs, and never use real students' details.

Bugs that don't expose or change data, like a page that crashes, are normal issues: open them in public.
