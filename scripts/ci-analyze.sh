#!/bin/sh
set -eu
log=$1
jobs=${2:-$(sysctl -n hw.ncpu)}
root=$(pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

config() {
  ruby -ryaml -e "puts YAML.load_file('.swiftlint.yml')['$1']"
}

whole=
set --
for rule in $(config analyzer_rules); do
  case "$rule" in
  capture_variable | unused_declaration) whole="$whole --only-rule $rule" ;;
  *) set -- "$@" --only-rule "$rule" ;;
  esac
done

if [ -n "$whole" ]; then
  (
    status=0
    swiftlint analyze --strict --compiler-log-path "$log" $whole > "$work/whole.out" 2>&1 || status=$?
    echo "$status" > "$work/whole.status"
  ) &
fi

if [ "$#" -gt 0 ]; then
  config included | tr '\n' '\0' | xargs -0 git ls-files -- | sed -n "/\.swift\$/s|^|$root/|p" > "$work/files"
  awk -v jobs="$jobs" -v dir="$work" '{ print > (dir "/slice." (NR % jobs)) }' "$work/files"
  for slice in "$work"/slice.*; do
    part=${slice##*.}
    (
      status=0
      tr '\n' '\0' < "$slice" | xargs -0 swiftlint analyze --strict --force-exclude --compiler-log-path "$log" "$@" > "$work/each-$part.out" 2>&1 || status=$?
      echo "$status" > "$work/each-$part.status"
    ) &
  done
fi

wait

analyzed() {
  sed -nE 's/^Done analyzing! .* in ([0-9]+) files?\.$/\1/p' "$1" | awk '{ n += $1 } END { print n + 0 }'
}

status=0
for out in "$work"/*.out; do
  sed -E "/^(Collecting|Analyzing) '/d; /^Analyzing Swift files/d" "$out"
  [ "$(cat "${out%.out}.status")" = 0 ] || status=1
done

each=0
for out in "$work"/each-*.out; do
  [ -e "$out" ] && each=$((each + $(analyzed "$out")))
done
if [ -n "$whole" ]; then
  total=$(analyzed "$work/whole.out")
  if [ "$#" -gt 0 ] && [ "$each" != "$total" ]; then
    echo "The file-by-file rules analyzed $each files, but the whole-program rules analyzed $total."
    status=1
  fi
else
  total=$each
fi
if [ "$total" = 0 ]; then
  echo "SwiftLint analyzed no files. Check that $log has the compiler invocations."
  status=1
fi
exit "$status"
