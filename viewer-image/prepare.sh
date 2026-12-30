#!/bin/sh
# Puts the tree beside the viewer each time the website starts.
set -eu

known_format=1
site=/tmp/site
package=${TREE_FILE:-/family.zip}

stop() {
  echo "aner-viewer: $1" >&2
  exit 1
}

if [ -n "${TREE_URL:-}" ]; then
  package=/tmp/family.zip
  curl --fail --silent --show-error --location --max-time 600 --output "$package" "$TREE_URL" ||
    stop "The file at TREE_URL could not be fetched."
fi
[ -f "$package" ] || stop "There is no file at $package. Mount family.zip from Aner there, or set TREE_URL."
[ -r "$package" ] || stop "The file at $package may not be read. Make it readable with: chmod a+r family.zip"

rm -rf "$site"
mkdir -p "$site"
unzip -q -o "$package" tree.json -d "$site" 2>/dev/null && jq -e '.format | numbers' "$site/tree.json" >/dev/null 2>&1 ||
  stop "This is not a file from \"Publish as a website\" in Aner. Other files are refused, because they can tell about the living."
[ "$(jq .format "$site/tree.json")" -le "$known_format" ] ||
  stop "The file is made by a newer Aner. Fetch the newest version of this image."
for folder in photos people; do
  unzip -q -o "$package" "$folder/*" -d "$site" 2>/dev/null || true
done
ln -s /viewer/* "$site"
rm "$site/index.html"

address=${SITE_URL:-}
address=${address%/}
[ -z "$address" ] || echo "$address" | grep -Eqx 'https?://[A-Za-z0-9.:/_-]+' ||
  stop "SITE_URL must be an address such as https://family.example.com"

allows_search=$(jq .allowsSearch "$site/tree.json")
jq -rj --rawfile page /viewer/index.html '
  . as $site
  | ($site.title | @html) as $title
  | ($site.description | @html) as $description
  | "<title>\($title)</title>
    <meta name=\"description\" content=\"\($description)\" />
    <meta property=\"og:type\" content=\"website\" />
    <meta property=\"og:title\" content=\"\($title)\" />
    <meta property=\"og:description\" content=\"\($description)\" />
    <meta property=\"og:url\" content=\"https://address.invalid/\" />
    <link rel=\"canonical\" href=\"https://address.invalid/\" />" as $head
  | $page | sub("<title>[^<]*</title>"; $head)
' "$site/tree.json" >"$site/index.html"

if [ "$allows_search" = true ]; then
  robots=""
  [ -n "$address" ] || echo "aner-viewer: Set SITE_URL to the address of the website, so search engines can be told what it is." >&2
  printf 'User-agent: *\nAllow: /\nSitemap: https://address.invalid/sitemap.xml\n' >"$site/robots.txt"
  {
    echo '<?xml version="1.0" encoding="UTF-8"?>'
    echo '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
    echo '<url><loc>https://address.invalid/</loc></url>'
    echo '<url><loc>https://address.invalid/people/</loc></url>'
    # A sitemap may hold 50,000 addresses, and the lists lead to everybody else.
    find "$site/people" -mindepth 2 -name index.html | sort | head -n 49000 |
      sed "s|^$site/\(.*\)index.html$|<url><loc>https://address.invalid/\1</loc></url>|"
    echo '</urlset>'
  } >"$site/sitemap.xml"
else
  robots=noindex
  rm -rf "$site/people"
fi

cat >/tmp/tree.conf <<EOF
set \$site_url "${address:-\$visited_scheme://\$http_host}";
set \$robots "$robots";
EOF
echo "aner-viewer: The website is ready."
