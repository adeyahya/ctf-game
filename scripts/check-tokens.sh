#!/usr/bin/env bash
# Fails when raw colours or inline styles appear outside webui/src/styles/tokens.css.
#
# All colours live in tokens.css and are mapped to Tailwind / shadcn theme tokens
# via @theme inline. Component files should use semantic token classes, never raw
# hex/rgb/hsl colours or inline styles.
#
# Usage: scripts/check-tokens.sh   (exit 1 lists every offending line)
set -euo pipefail
cd "$(dirname "$0")/.."

dir=webui/src
fail=0

check() {
  local label=$1 pattern=$2; shift 2
  local hits
  hits=$(grep -nHE "$pattern" "$@" 2>/dev/null | grep -vE ':\s*@media' || true)
  if [[ -n $hits ]]; then
    echo "loose $label:"
    echo "$hits" | sed 's/^/  /'
    fail=1
  fi
}

css=$(find "$dir" -name '*.css' ! -name tokens.css)
markup=$(find "$dir" \( -name '*.ts' -o -name '*.tsx' \) ; echo webui/index.html)

# shellcheck disable=SC2086
check "colour" '#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(' $css $markup
# Inline styles in markup or TSX bypass the tokens entirely.
# shellcheck disable=SC2086
check "inline style" 'style="|style=\{\{|\.style\.[a-zA-Z]+\s*=' $markup

if [[ $fail -ne 0 ]]; then
  echo "Use a token from $dir/styles/tokens.css (add one there if none fits)."
  exit 1
fi
echo "tokens ok"
