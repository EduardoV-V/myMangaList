#!/usr/bin/env bash
# Guarda e restaura o estado da coleta (data/collected/*.json, um arquivo por loja) na branch órfã
# `collector-data`, que tem um único commit reescrito a cada vez (o histórico do repositório não cresce).
#   ci-state.sh restore   baixa os arquivos de estado que existirem
#   ci-state.sh save      envia todos os arquivos de estado
set -euo pipefail
DIR=data/collected
REMOTE=${STATE_REMOTE:-origin}
BRANCH=collector-data

case "${1:-}" in
  restore)
    mkdir -p "$DIR"
    if git ls-remote --exit-code --heads "$REMOTE" "$BRANCH" >/dev/null 2>&1; then
      git fetch --quiet --depth=1 "$REMOTE" "$BRANCH"
      for name in $(git ls-tree --name-only FETCH_HEAD | grep '\.json$'); do
        git show "FETCH_HEAD:$name" > "$DIR/$name"
        echo "Estado restaurado: $name ($(wc -c < "$DIR/$name") bytes)."
      done
    else
      echo "Sem estado anterior: primeira execução."
    fi
    ;;
  save)
    shopt -s nullglob
    files=("$DIR"/*.json)
    [ ${#files[@]} -gt 0 ] || { echo "Nada a guardar."; exit 0; }
    entries=""
    for f in "${files[@]}"; do
      blob=$(git hash-object -w "$f")
      entries+=$(printf '100644 blob %s\t%s\n' "$blob" "$(basename "$f")")$'\n'
    done
    tree=$(printf '%s' "$entries" | git mktree)
    commit=$(GIT_AUTHOR_NAME=collector GIT_AUTHOR_EMAIL=collector@users.noreply.github.com \
             GIT_COMMITTER_NAME=collector GIT_COMMITTER_EMAIL=collector@users.noreply.github.com \
             git commit-tree "$tree" -m "Estado da coleta $(date -u +%F)")
    git push --quiet --force "$REMOTE" "$commit:refs/heads/$BRANCH"
    echo "Estado guardado em $BRANCH (${#files[@]} arquivo(s))."
    ;;
  *)
    echo "Uso: ci-state.sh restore|save" >&2
    exit 2
    ;;
esac
