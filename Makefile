PORT ?= 8080
export PORT

.PHONY: help run dev test check build icons clean

help:
	@printf '%s\n' \
	  'make run    Serve on http://127.0.0.1:$(PORT)/ (override with PORT=9000)' \
	  'make dev    Serve and open the default browser' \
	  'make test   Run all Node.js tests' \
	  'make check  Check JavaScript syntax and run tests' \
	  'make build  Prepare _site/ for GitHub Pages' \
	  'make icons  Render the app icons from assets/icons/icon.svg' \
	  'make clean  Remove _site/' \
	  'make help   Show this list'

run dev:
	@python3 -u -c 'import http.server as http, os, signal, sys, webbrowser; \
	server = http.ThreadingHTTPServer(("127.0.0.1", int(os.environ["PORT"])), http.SimpleHTTPRequestHandler); \
	url = "http://127.0.0.1:%d/" % server.server_port; \
	print(url, "(Ctrl+C to stop)"); \
	"$@" == "dev" and webbrowser.open(url); \
	signal.signal(signal.SIGINT, lambda *_: sys.exit(0)); \
	server.serve_forever()'

test:
	@node --test

check:
	@set -e; for file in src/*.js src/i18n/*.js test/*.js sw.js; do node --check "$$file"; done
	@$(MAKE) test

build: clean
	@mkdir _site
	@cp -R src assets _site/
	@revision=$$(git rev-parse --short HEAD 2>/dev/null || echo dev); \
		sed "s/v2 · dev/v2 · $$revision/" index.html > _site/index.html
	@# The original uses uppercase DOS filenames and lowercase links.
	@cd sabacc-v1/src && find . -type f | while IFS= read -r file; do \
		set -e; \
		dest="../../_site/sabacc-v1/$$(printf '%s' "$$file" | tr '[:upper:]' '[:lower:]')"; \
		mkdir -p "$$(dirname "$$dest")"; \
		cp "$$file" "$$dest"; \
	done
	@cp _site/sabacc-v1/index.htm _site/sabacc-v1/index.html
	@cp manifest.webmanifest _site/
	@# sw.js precaches the v2 game (not the v1 original or the social preview);
	@# its cache is named after a hash of those files, so a new build gets a new one.
	@cd _site && files=$$(find index.html manifest.webmanifest src assets -type f \
		! -name .DS_Store ! -path 'assets/prompts/*' ! -name social-preview.png | LC_ALL=C sort); \
		id=$$(cat $$files | shasum -a 256 | cut -c1-12); \
		list=$$(printf ",'%s'" $$files); \
		sed -e "s/@BUILD_ID@/$$id/" -e "s|/\*@FILES@\*/|$$list|" ../sw.js > sw.js; \
		echo "_site/ ($$(du -sh . | cut -f1)); sw.js precaches $$(echo $$files | wc -w | tr -d ' ') files"

# Renders the app icons from assets/icons/icon.svg with headless Chrome.
CHROME ?= /Applications/Google Chrome.app/Contents/MacOS/Google Chrome
icons:
	@tmp=$$(mktemp -d) && \
	printf '<body style="margin:0"><img src="file://%s/assets/icons/icon.svg" width=512 height=512>' "$$PWD" > $$tmp/r.html && \
	"$(CHROME)" --headless=new --disable-gpu --hide-scrollbars --window-size=512,512 --screenshot=$$tmp/i.png "file://$$tmp/r.html" 2>/dev/null && \
	magick $$tmp/i.png -strip assets/icons/icon-512.png && \
	for n in 192 180; do magick $$tmp/i.png -resize $${n}x$${n} -strip assets/icons/icon-$$n.png; done; \
	echo "icons rendered (scratch files in $$tmp)"

clean:
	@rm -rf _site
