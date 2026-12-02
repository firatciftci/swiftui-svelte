#!/bin/sh
set -eu

repo=sveltenative/sveltenative
dir=$(cd "$(dirname "$0")" && pwd)

case "${1:-}" in
  *[!0-9]* | "")
    echo "Usage: $0 <pull request number>" >&2
    exit 64
    ;;
esac

run_for() {
  for id in $(gh run list -R "$repo" --workflow ci.yml --event pull_request --commit "$1" --limit 20 --json databaseId,conclusion \
    --jq '.[] | select(.conclusion != "skipped") | .databaseId'); do
    if [ "$(gh run view "$id" -R "$repo" --json jobs --jq 'any(.jobs[]; .name == "Changes" and .conclusion != "skipped")')" = true ]; then
      echo "$id"
      return
    fi
  done
}

sha=$(gh pr view "$1" -R "$repo" --json headRefOid --jq .headRefOid)
if [ -z "$(run_for "$sha")" ]; then
  echo "There's no CI run to rerun for #$1 at $sha." >&2
  exit 1
fi

"$dir/local-ci.sh" "$sha"

id=$(run_for "$sha")
if [ "$(gh run view "$id" -R "$repo" --json status --jq .status)" != completed ]; then
  gh run cancel "$id" -R "$repo"
  until [ "$(gh run view "$id" -R "$repo" --json status --jq .status)" = completed ]; do sleep 10; done
fi
gh run rerun "$id" -R "$repo"
echo "Reran https://github.com/$repo/actions/runs/$id"
