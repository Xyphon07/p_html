"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { createServer, launchBrowser, normalizePdfFilename } = require("../script/p_html");

test("normalizes PDF filenames without allowing path separators", () => {
  assert.equal(normalizePdfFilename("../../my report.pdf"), "_.._my_report.pdf");
  assert.equal(normalizePdfFilename(""), "document.pdf");
});

test("serves the editor and converts HTML to a PDF", async (t) => {
  const browser = await launchBrowser();
  const server = createServer(browser);

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await browser.close();
  });

  const address = server.address();
  const origin = `http://127.0.0.1:${address.port}`;

  const editorResponse = await fetch(origin);
  assert.equal(editorResponse.status, 200);
  assert.match(await editorResponse.text(), /HTML source/);

  const rejectedResponse = await fetch(`${origin}/api/pdf`, {
    method: "POST",
    headers: { "Content-Type": "text/plain" },
    body: "<h1>Not JSON</h1>",
  });
  assert.equal(rejectedResponse.status, 415);

  const pdfResponse = await fetch(`${origin}/api/pdf`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      filename: "sample",
      html: "<!doctype html><html><body><h1>PDF test</h1></body></html>",
    }),
  });
  assert.equal(pdfResponse.status, 200);
  assert.equal(pdfResponse.headers.get("content-type"), "application/pdf");
  assert.equal(
    pdfResponse.headers.get("content-disposition"),
    'attachment; filename="sample.pdf"',
  );
  assert.equal(
    Buffer.from(await pdfResponse.arrayBuffer()).subarray(0, 5).toString(),
    "%PDF-",
  );
});
