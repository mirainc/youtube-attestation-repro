#!/usr/bin/env bash
# Usage: [VIDEO=<id>] [PAGE=<url>] ./run.sh [chrome|electron] [attempts]
# Each attempt plays the embed for 90 s as a brand-new YouTube visitor (empty browser profile).
# An affected visitor shows protectionStatus=2, then protectionStatus=3 mediaChunks=0, then onError 5.
set -euo pipefail; cd "$(dirname "$0")"
browser=${1:-chrome}; attempts=${2:-6}
case "$browser" in
  chrome)   image=yt-attestation-repro-chrome; dockerfile=chrome/Dockerfile ;;
  electron) image=yt-attestation-repro;        dockerfile=Dockerfile ;;
  *) echo "usage: ./run.sh [chrome|electron] [attempts]"; exit 2 ;;
esac
docker build --platform linux/amd64 -q -f "$dockerfile" -t "$image" . >/dev/null
affected=0
for n in $(seq 1 "$attempts"); do
  rm -rf profile-try; mkdir profile-try
  out=$(docker run --rm --init --platform linux/amd64 --shm-size=1g -e VIDEO="${VIDEO:-}" -e PAGE="${PAGE:-}" -v "$PWD/profile-try:/profile" "$image" 2>/dev/null | grep '^REPRO' || true)
  if ! grep -q 'protectionStatus' <<<"$out"; then
    echo "== attempt $n: ERROR, no stream responses (check Docker and the network)"; continue
  fi
  if grep -q 'onError 5' <<<"$out"; then
    affected=$((affected + 1)); echo "== attempt $n: AFFECTED"; echo "$out"
  else
    echo "== attempt $n: played normally ($(grep -c 'protectionStatus=1' <<<"$out") responses with status 1)"
  fi
done
rm -rf profile-try
echo "== $affected of $attempts fresh profiles affected"
