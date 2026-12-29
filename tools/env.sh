# Finds Blood, Clang and the WebAssembly linker for the other scripts: on the PATH or in ~/.blood.
# Settings for this computer come from .env, see .env.example.
if [ -f .env ]; then set -a; . ./.env; set +a; fi
export PATH="$HOME/.blood/bin:$PATH"
if [ -z "${BLOOD_CC:-}" ] && [ -x "$HOME/.blood/cc/clang" ]; then export BLOOD_CC="$HOME/.blood/cc/clang"; fi
if [ -z "${BLOOD_WASM_LD:-}" ] && ! command -v wasm-ld >/dev/null && [ -x "$HOME/.blood/lld/bin/wasm-ld" ]; then export BLOOD_WASM_LD="$HOME/.blood/lld/bin/wasm-ld"; fi
# The SDK that belongs to the chosen Xcode. Without this, its linker may get a newer one that it cannot read.
if [ -z "${SDKROOT:-}" ] && command -v xcrun >/dev/null; then
  sdk="$(xcrun --sdk macosx --show-sdk-path 2>/dev/null || true)"
  if [ -n "$sdk" ]; then export SDKROOT="$sdk"; fi
fi
missing=""
command -v blood >/dev/null || missing="$missing blood (https://blood-lang.org)"
[ -n "${BLOOD_CC:-}" ] || command -v clang >/dev/null || missing="$missing clang"
[ -n "${BLOOD_WASM_LD:-}" ] || command -v wasm-ld >/dev/null || missing="$missing wasm-ld (lld)"
if [ -n "$missing" ]; then echo "Install first:$missing" >&2; exit 1; fi
