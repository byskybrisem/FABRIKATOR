#!/bin/sh
# Shared Claude Code/Codex adapter. Existing memory loading is handled separately.
root=$(CDPATH='' cd -- "$(dirname -- "$0")/../.." && pwd -P) || exit 0
brain=${AI_BRAIN_DIR:-$(dirname -- "$root")/AI-BRAIN}
remote=$(git -C "$brain" remote get-url origin 2>/dev/null) || exit 0
case "$remote" in
    https://github.com/byskybrisem/AI-BRAIN|https://github.com/byskybrisem/AI-BRAIN.git|git@github.com:byskybrisem/AI-BRAIN.git) ;;
    *) exit 0 ;;
esac
runner="$brain/brain-index/brain_index.py"
[ -f "$runner" ] || exit 0
case "$1" in
    activity) python3 "$runner" activity FABRIKATOR --root "$root" --agent "$2" ;;
    flush)
        if [ "${AI_BRAIN_PUBLISH:-0}" = 1 ]; then
            set -- --publish
        else
            set --
        fi
        python3 "$runner" flush FABRIKATOR --root "$root" --background "$@"
        ;;
esac
exit 0
