#!/usr/bin/env bash
#
# @Author: José Sánchez-Gallego (gallegoj@uw.edu)
# @Date: 2026-12-24
# @Filename: create-electron-update.sh
# @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
#
# Creates the zip file with which the versions of boson that use Electron (up to 0.7.0)
# update to this one. Usage: create-electron-update.sh <boson.app> <output.zip>
#
# They get it from https://update.electronjs.org, and only install it if it has the same
# identifier as they do, and is signed by the same team (see `SQRLCodeSignature.m` in
# Squirrel.Mac). So this is a copy of the application in which only those are different.
# The next update replaces it with the normal one.

set -euo pipefail

app=$1
output=$2
identifier=com.electron.boson

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
copy="$work/$(basename "$app")"
ditto "$app" "$copy"

/usr/libexec/PlistBuddy -c "Set :CFBundleIdentifier $identifier" "$copy/Contents/Info.plist"
codesign --force --options runtime --timestamp --sign "$APPLE_SIGNING_IDENTITY" "$copy"

# The requirement of 0.7.0, from `codesign -d -r- boson.app`.
requirement="identifier \"$identifier\" and anchor apple generic"
requirement+=" and certificate 1[field.1.2.840.113635.100.6.2.6]"
requirement+=" and certificate leaf[field.1.2.840.113635.100.6.1.13]"
requirement+=" and certificate leaf[subject.OU] = $APPLE_TEAM_ID"
codesign --verify --strict --verbose=2 -R="$requirement" "$copy"

ditto -c -k --keepParent "$copy" "$work/notarise.zip"
xcrun notarytool submit "$work/notarise.zip" --wait \
  --apple-id "$APPLE_ID" --password "$APPLE_PASSWORD" --team-id "$APPLE_TEAM_ID"
# This fails if it was not accepted.
xcrun stapler staple "$copy"

ditto -c -k --sequesterRsrc --keepParent "$copy" "$output"
echo "Created $output"
