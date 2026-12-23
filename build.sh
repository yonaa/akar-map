#!/bin/sh
# src/* -> index.html (single file)
cd "$(dirname "$0")" && { cat src/head.html src/base.css src/app.css src/fonts.css src/density.css; printf '</style>\n</head>\n<body>\n<header id="top"></header>\n<main id="view"></main>\n<div id="toast" role="status" hidden></div>\n<script>\n'; cat src/sample.js src/engine.js src/density.js src/app.js; printf '\n</script>\n</body>\n</html>\n'; } > index.html && wc -c index.html
