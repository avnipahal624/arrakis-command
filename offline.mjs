import { readFileSync, writeFileSync, existsSync } from "node:fs";
const read = (p) => readFileSync("dist/" + p, "utf8");
const uri = (p) => {
  if (!existsSync("dist/" + p)) throw Error("Missing asset " + p);
  const mime = {
    jpg: "image/jpeg",
    webp: "image/webp",
    woff: "font/woff",
    woff2: "font/woff2",
  }[p.split(".").pop()];
  if (!mime) throw Error("Unknown asset " + p);
  return (
    "data:" + mime + ";base64," + readFileSync("dist/" + p).toString("base64")
  );
};
const index = read("index.html");
const images = new Map();
const css = read(index.match(/href="\/([^"]+\.css)"/)[1]).replace(
  /url\(["']?\/([^"')]+)["']?\)/g,
  (_, p) => {
    if (!/\.(jpg|webp)$/.test(p)) return 'url("' + uri(p) + '")';
    if (!images.has(p)) images.set(p, "--photo" + images.size);
    return "var(" + images.get(p) + ")";
  },
);
const data =
  ":root{" +
  [...images].map(([p, id]) => id + ':url("' + uri(p) + '")').join(";") +
  "}";
const js = read(index.match(/src="\/([^"]+\.js)"/)[1]).replace(
  /\/(assets\/[a-zA-Z0-9_/-]+\.(?:webp|jpg))/g,
  (_, p) => uri(p),
);
if (/<\/script/i.test(js) || /\/assets\//.test(js + css))
  throw Error("External references in offline bundle");
const result = index
  .replace("<html ", "<html data-offline ")
  .replace(
    "<head>",
    `<head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'none'; img-src data:; font-src data:">`,
  )
  .replace(/<script .*?<\/script>/, "")
  .replace(
    /<link rel="stylesheet".*?>/,
    () => "<style>" + data + css + "</style>",
  )
  .replace("</body>", () => '<script type="module">' + js + "</script></body>");
// Verify both entry points before writing either deliverable.
const demo = result.replace(
  "<html data-offline ",
  "<html data-offline data-demo ",
);
if (
  demo === result ||
  !result.includes("<html data-offline ") ||
  !result.includes("connect-src 'none'") ||
  !result.includes("data:font/woff2;base64,") ||
  !result.includes("data:image/webp;base64,") ||
  /<(script|img|link)\b[^>]*\s(?:src|href)=/i.test(result) ||
  !result.includes('<script type="module">') ||
  !result.includes("<style>")
)
  throw Error(
    "Expected a standalone page with inline assets and a demo launch flag.",
  );
for (const [name, html] of [
  ["Arrakis-Command.html", result],
  ["Arrakis-Command-Demo.html", demo],
]) {
  writeFileSync(name, html);
  console.log(name, Buffer.byteLength(html), "bytes");
}
