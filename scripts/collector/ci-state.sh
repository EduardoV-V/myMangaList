#!/usr/bin/env bash
# Guarda e restaura o estado da coleta na branch órfã `collector-data`, que tem um único commit
# reescrito a cada vez (o histórico do repositório não cresce).
#   ci-state.sh restore   baixa data/collected/panini.json, se existir
#   ci-state.sh save      envia data/collected/panini.json
set -euo pipefail
FILE=data/collected/panini.json
REMOTE=${STATE_REMOTE:-origin}
BRANCH=collector-data

case "${1:-}" in
  restore)
    mkdir -p data/collected
    if git ls-remote --exit-code --heads "$REMOTE" "$BRANCH" >/dev/null 2>&1; then
      git fetch --quiet --depth=1 "$REMOTE" "$BRANCH"
      git show FETCH_HEAD:panini.json > "$FILE"
      echo "Estado restaurado ($(wc -c < "$FILE") bytes)."
    else
      echo "Sem estado anterior: primeira execução."
    fi
    ;;
  save)
    [ -f "$FILE" ] || { echo "Nada a guardar."; exit 0; }
    blob=$(git hash-object -w "$FILE")
    tree=$(printf '100644 blob %s\tpanini.json\n' "$blob" | git mktree)
    commit=$(GIT_AUTHOR_NAME=collector GIT_AUTHOR_EMAIL=collector@users.noreply.github.com \
             GIT_COMMITTER_NAME=collector GIT_COMMITTER_EMAIL=collector@users.noreply.github.com \
             git commit-tree "$tree" -m "Estado da coleta $(date -u +%F)")
    git push --quiet --force "$REMOTE" "$commit:refs/heads/$BRANCH"
    echo "Estado guardado em $BRANCH."
    ;;
  *)
    echo "Uso: ci-state.sh restore|save" >&2
    exit 2
    ;;
esac
