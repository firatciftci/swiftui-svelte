#!/bin/sh
set -u

trusted=firatciftci
first=${LOCAL_CI_FIRST_WAIT:-180}
cap=${LOCAL_CI_MAX_WAIT:-9000}
poll=${LOCAL_CI_POLL:-30}
stale=${LOCAL_CI_STALE:-1500}

finish() {
  echo "$1"
  echo "macOS jobs that passed locally: $2"
  echo "jobs=$2" >> "$GITHUB_OUTPUT"
  exit 0
}

fall_back() {
  finish "::warning::$1, so every macOS job runs here." "[]"
}

read_status() {
  body=$(gh api "repos/$GITHUB_REPOSITORY/commits/$SHA/statuses?per_page=100") || return 1
  status=$(printf '%s' "$body" | jq -ce --arg sha "$SHA" --arg trusted "$trusted" '
    [.[] | select(.context == "local-ci/macos" and .creator.login == $trusted and (.url | endswith("/statuses/" + $sha)))][0]
    // {state: "none"}') || return 1
  state=$(printf '%s' "$status" | jq -r .state) || return 1
  description=$(printf '%s' "$status" | jq -r '.description // ""') || return 1
}

minutes() {
  echo "$(($1 / 60))m $(($1 % 60))s"
}

waiting=false
if [ "$EVENT" = merge_group ]; then
  waiting=true
  echo "Waiting for a local-ci/macos status by $trusted on $SHA: up to $(minutes "$first") for the run to start, then up to $(minutes "$cap") in all."
fi

start=$(date +%s)
errors=0
while :; do
  if read_status; then
    errors=0
  else
    errors=$((errors + 1))
    if [ "$waiting" = false ] || [ "$errors" -ge 3 ]; then
      fall_back "Couldn't read the local-ci/macos status"
    fi
    echo "Couldn't read the local-ci/macos status ($errors of 3 tries)."
    sleep "$poll"
    continue
  fi
  elapsed=$(($(date +%s) - start))
  case "$state" in
    success)
      if ! jobs=$(printf '%s' "$status" | jq -c '.description | sub(" \\(.*\\)$"; "") | split(", ") | map(split(" ")[0] | select(test("\\A[a-z0-9-]+\\z")))'); then
        fall_back "Couldn't read the job list in the local-ci/macos status ($description)"
      fi
      finish "local-ci/macos passed after $(minutes "$elapsed"): $description" "$jobs"
      ;;
    failure | error)
      finish "local-ci/macos reports $state ($description), so every macOS job runs here." "[]"
      ;;
    pending)
      if [ "$waiting" = false ]; then
        finish "local-ci/macos is still pending, so every macOS job runs here." "[]"
      fi
      if ! age=$(printf '%s' "$status" | jq -r 'now - (.created_at | fromdateiso8601) | floor'); then
        fall_back "Couldn't read the time of the local-ci/macos status"
      fi
      if [ "$age" -ge "$stale" ]; then
        fall_back "The local run hasn't updated local-ci/macos for $(minutes "$age")"
      fi
      if [ "$elapsed" -ge "$cap" ]; then
        fall_back "local-ci/macos is still pending after $(minutes "$elapsed")"
      fi
      echo "Still running on the maintainer's Mac after $(minutes "$elapsed"): $description"
      ;;
    none)
      if [ "$waiting" = false ]; then
        finish "There's no local-ci/macos status by $trusted, so every macOS job runs here." "[]"
      fi
      if [ "$elapsed" -ge "$first" ]; then
        finish "No local run started within $(minutes "$first"), so every macOS job runs here." "[]"
      fi
      echo "No local-ci/macos status yet after $(minutes "$elapsed")."
      ;;
    *)
      fall_back "local-ci/macos has an unknown state ($state)"
      ;;
  esac
  sleep "$poll"
done
