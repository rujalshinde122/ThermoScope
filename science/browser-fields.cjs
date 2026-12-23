// Evaluate the JavaScript actually bundled in the original app, without its DOM.
const fs = require("node:fs")
const vm = require("node:vm")
const path = require("node:path")
const html = fs.readFileSync(path.join(__dirname, "../ThermoScope.html"), "utf8")
const script = html.split("<script>")[1].split("</script>")[0]
const end = script.indexOf("// Independently refit")
if (end < 0) throw Error("Check original bundle boundary")
const fields = vm.runInNewContext(script.slice(0, end) + "\n;[pred, ref]")
process.stdout.write(JSON.stringify(fields.map(series=>series.map(row=>[...row]))))
