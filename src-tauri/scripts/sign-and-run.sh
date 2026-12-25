#!/bin/sh
#
# @Author: José Sánchez-Gallego (gallegoj@uw.edu)
# @Date: 2026-12-24
# @Filename: sign-and-run.sh
# @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
#
# Runs a program built by Cargo. If it is boson, and BOSON_SIGNING_IDENTITY has the name of
# a certificate, it signs it first. Otherwise the keychain would identify the application
# by its contents, and ask for permission to read the passwords after each change.

program=$1
shift

# Not for the tests, which are also run with this script.
if [ -n "$BOSON_SIGNING_IDENTITY" ] && [ "$(basename "$program")" = boson ]; then
  codesign --force --timestamp=none --identifier org.sdss.boson \
    --sign "$BOSON_SIGNING_IDENTITY" "$program" ||
    echo "boson could not be signed, so the keychain may ask for permission." >&2
fi

exec "$program" "$@"
