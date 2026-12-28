#!/usr/bin/env bash
# Fails when a raw design value appears outside webui/static/tokens.css.
#
# Raw values: hex/rgb/hsl colours, lengths and durations with units
# (px rem em ms s vh vw), and numeric opacity. Breakpoints in @media lines
# are allowed because CSS can't read custom properties there.
#
# Usage: scripts/check-tokens.sh   (exit 1 lists every offending line)
set -euo pipefail
cd "$(dirname "$0")/.."

dir=webui/static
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
markup=$(find "$dir" -name '*.html' -o -name '*.js')

# shellcheck disable=SC2086
check "colour" '#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(' $css
# shellcheck disable=SC2086
check "length/duration" '[^a-zA-Z_-][0-9]*\.?[0-9]+(px|rem|em|ms|s|vh|vw)\b' $css
# shellcheck disable=SC2086
check "opacity" 'opacity:\s*0?\.[0-9]' $css
# Inline styles in markup or script bypass the tokens entirely.
# shellcheck disable=SC2086
check "inline style" 'style="|\.style\.[a-zA-Z]+\s*=' $markup

if [[ $fail -ne 0 ]]; then
  echo "Use a token from $dir/tokens.css (add one there if none fits)."
  exit 1
fi
echo "tokens ok"
