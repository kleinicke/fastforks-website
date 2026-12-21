# Frozen data snapshots

`v0.2.0/` is the website data (`cards/`, `docs/`, `models.json`, `benchmarks.json`, same layout as `src/lib/data`)
generated from the fastforks tag `v0.2.0`. Every number comes from that tag's own files.

`v0.3.0/` was generated from the fastforks tag `v0.3.0` (commit 16fc3ecd) the same way, with no patch needed.

`src/lib/data/` (the site's `/next`) is synced from the fastforks development branch, `dev/v0.5.1` since 0.5.0 was released.

`v0.4.0/` was generated from the fastforks tag `v0.4.0` (commit 6b6dff63) the same way. It is the first one with
`comfyui/` (the example workflows).

`v0.4.1/` was generated from the fastforks tag `v0.4.1` (commit 6ba6b8e5) the same way.

`v0.5.0/` was generated from the fastforks tag `v0.5.0` (commit 6fc6a3153) the same way, with no patch needed.

`site-ref` names the site commit the releases are built from (see `scripts/build-versions.ts`).

`v0.2.1/` was generated from the branch `origin/dev/v0.2.1` (commit a9816f40) before the tag existed: regenerate it
against the tag once `v0.2.1` is released (same command with `/tmp/ff-v0.2.1` checked out at the tag; the branch's own
`tools/site_data.py` needs no patch).

## Regenerate

```sh
cd /Users/florian/Projects/cursor/fastforks
git worktree add --detach /tmp/ff-v0.2.0 v0.2.0
cp <patched site_data.py, see below> /tmp/ff-v0.2.0/tools/site_data.py   # never committed
cd /Users/florian/Projects/cursor/fastforks-website
FASTFORKS_REPO=/tmp/ff-v0.2.0 \
FASTFORKS_PYTHON=/Users/florian/Projects/cursor/fastforks/.venv/bin/python \
PYTHONPATH=/tmp/ff-v0.2.0/src:/tmp/ff-v0.2.0/tools \
  node scripts/sync-data.ts --out snapshots/v0.2.0
git -C /Users/florian/Projects/cursor/fastforks worktree remove --force /tmp/ff-v0.2.0
```

`FASTFORKS_PYTHON` makes `scripts/sync-data.ts` run `tools/site_data.py` and `python -m fastforks list` with that
interpreter instead of `uv run --project` (no new environment). Examples whose image is not in `static/examples/`
are dropped from the cards (the script reports them).

## Patch to the tag's tools/site_data.py (the tag ships its own; the only change)

```diff
-    for d, title in g._DATASETS[task].items():  # noqa: SLF001
+    for d, title in g._DATASETS.get(task, {}).items():  # noqa: SLF001
```

(the `edges` task has no eval datasets in the tag's gen_docs; it gets an empty quality list).
