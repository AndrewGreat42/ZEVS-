import { readFileSync, writeFileSync } from "node:fs";
const read = (path) => readFileSync("dist-demo/" + path, "utf8");
const html = read("index.html")
  .replace(
    /<script [^>]*src="\/([^"]+)"[^>]*><\/script>/,
    (_, js) => '<script type="module">' + read(js).replace(/<\/script/gi, "<\\/script") + "</script>",
  )
  .replace(/<link [^>]*href="\/(assets\/[^"]+\.css)"[^>]*>/, (_, css) => "<style>" + read(css) + "</style>");
writeFileSync("dist-demo/ZEVS-demo.html", html);
