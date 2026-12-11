#!/usr/bin/env bash
# Run from nodia-server against the builds from this CI run.
set -euo pipefail

export DOTENV_CONFIG_PATH=/dev/null
node test/business-ecommerce-storefront-cache.integration.mjs
node test/business-ecommerce-content-and-storefront.integration.mjs
