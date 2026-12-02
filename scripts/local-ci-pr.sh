#!/bin/sh
set -eu

repo=sveltenative/sveltenative
dir=$(cd "$(dirname "$0")" && pwd)

case "${1:-}" in
  queue)
    id=$(gh run list -R "$repo" --workflow ci.yml --event merge_group --limit 20 --json databaseId,status \
      --jq '[.[] | select(.status != "completed")][0].databaseId // empty')
    ;;
  *[!0-9]* | "")
    echo "Usage: $0 <pull request number>|queue" >&2
    exit 64
    ;;
  *)
    sha=$(gh pr view "$1" -R "$repo" --json headRefOid --jq .headRefOid)
    id=$(gh run list -R "$repo" --workflow ci.yml --event pull_request --commit "$sha" --limit 20 --json databaseId,conclusion \
      --jq '[.[] | select(.conclusion != "skipped")][0].databaseId // empty')
    ;;
esac

if [ -z "$id" ]; then
  echo "There's no CI run to rerun for $1." >&2
  exit 1
fi

"$dir/local-ci.sh" "$(gh run view "$id" -R "$repo" --json headSha --jq .headSha)"

if [ "$(gh run view "$id" -R "$repo" --json status --jq .status)" != completed ]; then
  gh run cancel "$id" -R "$repo"
  until [ "$(gh run view "$id" -R "$repo" --json status --jq .status)" = completed ]; do sleep 10; done
fi
gh run rerun "$id" -R "$repo"
echo "Reran https://github.com/$repo/actions/runs/$id"
