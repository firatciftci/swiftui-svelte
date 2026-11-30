#!/bin/sh
set -eu

source="$PWD"
work="$(mktemp -d)"
git clone --quiet "$MIRROR_URL" "$work"
cd "$work"
git checkout --quiet -B main
git rm -r --quiet --ignore-unmatch .
cp -R "$source/Package.swift" "$source/Sources" "$source/LICENSE" .
cp "$source/scripts/mirror/README.md" README.md
git add --all
if ! git diff --cached --quiet; then
  git -c user.name="github-actions[bot]" \
    -c user.email="41898282+github-actions[bot]@users.noreply.github.com" \
    commit --quiet --message "Sync sveltenative/swiftui@$SOURCE_SHA"
fi
git push --quiet origin main
case "$GITHUB_REF" in
  refs/tags/*)
    git tag "$GITHUB_REF_NAME"
    git push --quiet origin "$GITHUB_REF_NAME"
    ;;
esac
