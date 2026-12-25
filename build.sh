#!/bin/sh
# src/* -> demo/index.html (single file)
cd "$(dirname "$0")" && { cat src/head.html src/base.css src/app.css src/ribbon.css src/fonts.css src/density.css; printf '</style>\n</head>\n<body>\n<header id="top"></header>\n<main id="view"></main>\n<div id="toast" role="status" hidden></div>\n<script>\n'; cat src/sample.js src/engine.js src/density.js src/ribbon.js src/app.js; printf '\n</script>\n</body>\n</html>\n'; } > demo/index.html && wc -c demo/index.html
