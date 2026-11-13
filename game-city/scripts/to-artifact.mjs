// Strips the document wrapper from the single-file build so it can be published as a claude.ai artifact page.
import { readFileSync, writeFileSync } from "node:fs";
const html = readFileSync("dist-artifact/index.html", "utf8");
const head = html.match(/<head>([\s\S]*?)<\/head>/)[1].replace(/<meta charset[^>]*>|<meta name="viewport"[^>]*>/g, "");
const body = html.match(/<body>([\s\S]*?)<\/body>/)[1];
// Module scripts in <head> must run after #root exists, so move them to the end.
const scripts = [...head.matchAll(/<script[\s\S]*?<\/script>/g)].map((m) => m[0]);
const rest = head.replace(/<script[\s\S]*?<\/script>/g, "");
writeFileSync("dist-artifact/artifact.html", rest.trim() + "\n" + body.trim() + "\n" + scripts.join("\n"));
console.log("wrote dist-artifact/artifact.html");
