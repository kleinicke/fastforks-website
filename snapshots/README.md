# Frozen data snapshots

`v0.2.0/` is the website data (`cards/`, `docs/`, `models.json`, `benchmarks.json`, same layout as `src/lib/data`)
generated from the fastforks tag `v0.2.0`. Every number comes from that tag's own files.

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
