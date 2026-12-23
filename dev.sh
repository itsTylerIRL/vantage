#!/usr/bin/env bash
# Push desk/ into the dev comet and commit. Usage: ./dev.sh [pier-dir] [tmux-session]
set -euo pipefail
PIER=${1:-$HOME/urbit-dev/devcomet}
SESSION=${2:-devcomet}
rsync -a --delete "$(dirname "$0")/desk/" "$PIER/vantage/"
# the session may have other panes open: only type into the one running the ship
PANE=$(tmux list-panes -s -t "$SESSION" -F '#{pane_id} #{pane_current_command}' | awk '$2=="urbit"{print $1; exit}')
[ -n "$PANE" ] || { echo "no pane running urbit in $SESSION" >&2; exit 1; }
tmux send-keys -t "$PANE" C-u; sleep .3
tmux send-keys -t "$PANE" '|commit %vantage'; sleep .5; tmux send-keys -t "$PANE" Enter
echo "committed; watch with: tmux attach -t $SESSION"
