import fs from "node:fs";
const read = (file) => fs.readFileSync("dist/" + file, "utf8");
const inline = read("index.html")
  .replace(
    /<script type="module" crossorigin src="\/(.*?)"><\/script>/,
    (_, file) =>
      '<script type="module">' +
      read(file).replaceAll("</script", "<\\/script") +
      "</script>",
  )
  .replace(
    /<link rel="stylesheet" crossorigin href="\/(.*?)">/,
    (_, file) => "<style>" + read(file) + "</style>",
  );
if (inline.includes('src="/assets/')) throw Error("Check bundle layout");
fs.writeFileSync("dist/Studio.html", inline);
