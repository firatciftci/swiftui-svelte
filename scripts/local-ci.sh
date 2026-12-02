#!/bin/sh
set -eu

repo=sveltenative/sveltenative
trusted=firatciftci
root=$(cd "$(dirname "$0")/.." && pwd)

case "${1:-}" in
  *[!0-9a-f]* | "") sha= ;;
  *) sha=$1 ;;
esac
if [ "${#sha}" -ne 40 ]; then
  echo "Usage: $0 <full commit SHA>" >&2
  exit 64
fi

if [ -z "${LOCAL_CI_LOCKED:-}" ]; then
  LOCAL_CI_LOCKED=1 exec lockf -t 0 "$(git -C "$root" rev-parse --path-format=absolute --git-common-dir)/local-ci.lock" "$0" "$@"
fi

login=$(gh api user --jq .login)
if [ "$login" != "$trusted" ]; then
  echo "CI trusts local-ci/macos statuses only from $trusted, and gh is signed in as $login." >&2
  exit 1
fi

require_author() {
  if [ "$2" != "$trusted" ]; then
    echo "#$1 is by $2. Local CI runs only $trusted's pull requests." >&2
    exit 1
  fi
}

if ! gh api --silent "repos/$repo/commits/$sha"; then
  echo "GitHub doesn't have $sha. Push it first: CI reads the local-ci/macos status from the commit there." >&2
  exit 1
fi

git -C "$root" fetch --quiet origin main "$sha"
pr=$(gh api "repos/$repo/commits/$sha/pulls" --jq "[.[] | select(.state == \"open\" and .head.sha == \"$sha\")][0] // empty")
queue=$(git -C "$root" ls-remote origin 'refs/heads/gh-readonly-queue/main/*')
ref=$(printf '%s\n' "$queue" | awk -v sha="$sha" '$1 == sha { print $2; exit }')

if [ -n "$pr" ]; then
  require_author "$(printf '%s' "$pr" | jq -r .number)" "$(printf '%s' "$pr" | jq -r .user.login)"
  base=$(printf '%s' "$pr" | jq -r .base.sha)
  git -C "$root" fetch --quiet origin "$base"
  base=$(git -C "$root" merge-base "$base" "$sha")
  github=$(printf '%s' "$pr" | jq -c --arg sha "$sha" --arg base "$base" \
    '{event_name: "pull_request", sha: $sha, event: {pull_request: {head: {sha: $sha}, base: {sha: $base}, labels: [.labels[] | {name}]}}}')
elif [ -n "$ref" ]; then
  base=${ref##*-}
  printf '%s\n' "$queue" | awk '{ print $1 }' | xargs git -C "$root" fetch --quiet origin
  printf '%s\n' "$queue" | while read -r head name; do
    if git -C "$root" merge-base --is-ancestor "$head" "$sha"; then
      number=${name##*/pr-}
      number=${number%%-*}
      require_author "$number" "$(gh pr view "$number" -R "$repo" --json author --jq .author.login)"
    fi
  done
  github=$(jq -nc --arg sha "$sha" --arg base "$base" \
    '{event_name: "merge_group", sha: $sha, event: {merge_group: {head_sha: $sha, base_sha: $base}}}')
  event=merge_group
elif git -C "$root" merge-base --is-ancestor "$sha" origin/main; then
  github=$(jq -nc --arg sha "$sha" '{event_name: "push", sha: $sha, event: {}}')
else
  echo "$sha isn't the head of an open pull request, a merge group, or a commit on main." >&2
  exit 1
fi

event=${event:-}
logs=$root/build/local-ci/$sha
work=$HOME/Library/Caches/sn-localci/$sha
SIMULATOR_PREFIX=sn-localci-$(printf '%.8s' "$sha")-
export SIMULATOR_PREFIX

post() {
  gh api --silent "repos/$repo/statuses/$sha" -f "state=$1" -f context=local-ci/macos -f "description=$(printf '%s' "$2" | cut -c 1-140)"
}

heartbeat() {
  until [ -f "$logs/plan" ] || [ -f "$logs/stop" ]; do sleep 2; done
  while [ ! -f "$logs/stop" ]; do
    post pending "Running $(cat "$logs/plan")" || true
    ticks=0
    while [ "$ticks" -lt 300 ] && [ ! -f "$logs/stop" ]; do
      sleep 2
      ticks=$((ticks + 1))
    done
  done
}

beat=
owed=
finish() {
  if [ -n "$beat" ]; then
    touch "$logs/stop"
    wait "$beat" || true
    beat=
  fi
  owed=
  post "$1" "$2"
  echo "Posted local-ci/macos ($1) on $sha: $2"
}

cleanup() {
  if [ -n "$owed" ]; then
    finish error "Stopped before it finished" || true
  fi
  xcrun simctl list devices --json \
    | jq -r --arg prefix "$SIMULATOR_PREFIX" '.devices[][] | select(.name | startswith($prefix)) | .udid' \
    | while read -r udid; do
      xcrun simctl shutdown "$udid" 2> /dev/null || true
      xcrun simctl delete "$udid"
    done
  git -C "$root" worktree remove --force "$work" 2> /dev/null || true
  rm -rf "$logs/temp"
}
trap cleanup EXIT
trap 'exit 130' INT TERM

git -C "$root" worktree remove --force "$work" 2> /dev/null || true
rm -rf "$logs"
mkdir -p "$logs"
if [ "$event" = merge_group ]; then
  owed=1
  post pending "Starting on the maintainer's Mac"
  heartbeat &
  beat=$!
fi
git -C "$root" worktree add --quiet --detach "$work" "$sha"
echo "Running the macOS jobs of $(printf '%s' "$github" | jq -r .event_name) on $sha. Logs: $logs"

if ! node "$root/scripts/local-ci.ts" "$work" "$logs" "$github"; then
  if [ -n "$owed" ]; then
    finish failure "$(cat "$logs/description" 2> /dev/null || echo "A macOS job failed")"
  fi
  exit 1
fi
if [ -f "$logs/description" ]; then
  finish success "$(cat "$logs/description")"
elif [ -n "$owed" ]; then
  finish error "This commit runs no macOS jobs"
fi
