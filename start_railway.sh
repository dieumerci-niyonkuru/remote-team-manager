#!/bin/bash
# Kept for older Railway setups that point here. The app needs an ASGI server
# (Daphne) for live chat and notifications, which start.sh runs, together with
# migrations and static files.
set -e
exec "$(dirname "$0")/start.sh"
