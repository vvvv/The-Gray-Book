if exist _site rmdir /s /q _site
docfx build docfx.json && node scripts/convert-png-to-webp.mjs _site && node scripts/postbuild-seo-llm.mjs _site && docfx serve
