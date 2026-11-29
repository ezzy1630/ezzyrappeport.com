#!/usr/bin/env bash
# Checks the live site the way a visitor and X's link unfurler see it: every page in the sitemap, and the
# link-preview card each page advertises in its meta tags (og:image PNG, og:video MP4, twitter:player page).
# The MP4 must answer a byte-range request with 206, which Safari (and so X's player on iPhone) needs.
# Each failing URL is retried once after 20s so a single slow redraw doesn't raise an alarm.
# Exits non-zero when anything is down; .github/workflows/uptime.yml runs it on a schedule.
#
#   .github/uptime-check.sh [base-url]
set -uo pipefail

BASE="${1:-https://www.ezzyrappeport.com}"
fails=0

# check <url> <status> <content-type prefix> <min bytes> [curl args...]
check() {
  local url=$1 want=$2 type=$3 min=$4 code ctype size
  shift 4
  for attempt in 1 2; do
    IFS='|' read -r code ctype size < <(curl -s -o /dev/null --max-time 90 -w '%{http_code}|%{content_type}|%{size_download}' "$@" "$url" || true)
    if [[ $code == "$want" && $ctype == "$type"* && ${size:-0} -ge $min ]]; then
      echo "ok    $code ${size}B  $url"
      return
    fi
    [[ $attempt == 1 ]] && sleep 20
  done
  echo "FAIL  $url: got ${code:-none} '${ctype}' ${size:-0}B, want $want '$type' >= ${min}B"
  fails=$((fails + 1))
}

meta() { grep -oE "<meta (property|name)=\"$1\" content=\"[^\"]+\"" <<<"$2" | head -1 | sed -E 's/.*content="([^"]+)"/\1/'; }

pages=$(curl -s --max-time 30 "$BASE/sitemap-0.xml" | grep -oE '<loc>[^<]+</loc>' | sed -E 's#</?loc>##g')
if [[ -z $pages ]]; then
  echo "FAIL  $BASE/sitemap-0.xml: no pages listed"
  exit 1
fi

for page in $pages; do
  page=${page/https:\/\/www.ezzyrappeport.com/$BASE}
  check "$page" 200 text/html 1000
  html=$(curl -s --max-time 30 "$page")
  image=$(meta og:image "$html") video=$(meta og:video "$html") player=$(meta twitter:player "$html")
  for v in image video player; do
    [[ -n ${!v} ]] || { echo "FAIL  $page: no $v in its meta tags"; fails=$((fails + 1)); }
  done
  [[ -n $image ]] && check "$image" 200 image/png 5000
  [[ -n $video ]] && check "$video" 206 video/mp4 2 -H 'Range: bytes=0-1'
  [[ -n $player ]] && check "$player" 200 text/html 200
done

echo
if ((fails)); then
  echo "$fails check(s) failed."
  exit 1
fi
echo "All checks passed."
