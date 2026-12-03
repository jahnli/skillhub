#!/bin/sh
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
aliases="$root/web/docker-entrypoint.d/10-product-environment.envsh"

AI_ASSET_WEB_BASE_PATH=/ai-asset/ SKILLHUB_WEB_BASE_PATH=/legacy/ \
  sh -c '. "$1"; test "$SKILLHUB_WEB_BASE_PATH" = /ai-asset/' sh "$aliases"
AI_ASSET_WEB_BASE_PATH= SKILLHUB_WEB_BASE_PATH=/legacy/ \
  sh -c '. "$1"; test "$SKILLHUB_WEB_BASE_PATH" = /legacy/' sh "$aliases"

# Alias values must be preserved literally, including spaces and shell syntax.
AI_ASSET_TOKEN='fixture ; $not_a_variable "quoted"' \
  sh -c '. "$1"; test "$SKILLHUB_TOKEN" = "$AI_ASSET_TOKEN"' sh "$aliases"
printf '%s\n' 'AI Asset environment priority, legacy fallback and literal values passed'
