PORT ?= 8080
export PORT

.PHONY: help run dev test check build clean

help:
	@printf '%s\n' \
	  'make run    Serve on http://127.0.0.1:$(PORT)/ (override with PORT=9000)' \
	  'make dev    Serve and open the default browser' \
	  'make test   Run all Node.js tests' \
	  'make check  Check JavaScript syntax and run tests' \
	  'make build  Prepare _site/ for GitHub Pages' \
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
	@set -e; for file in src/*.js src/i18n/*.js test/*.js; do node --check "$$file"; done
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

clean:
	@rm -rf _site
