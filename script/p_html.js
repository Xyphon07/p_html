"use strict";

const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const puppeteer = require("puppeteer");

const HOST = "127.0.0.1";
const MAX_REQUEST_BYTES = 2 * 1024 * 1024;
const PROJECT_ROOT = path.resolve(__dirname, "..");
const STATIC_FILES = new Map([
  ["/", ["p_html.html", "text/html; charset=utf-8"]],
  ["/style/p_html.css", ["style/p_html.css", "text/css; charset=utf-8"]],
  ["/script/app.js", ["script/app.js", "text/javascript; charset=utf-8"]],
]);

class RequestError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

function normalizePdfFilename(value) {
  const stem = (typeof value === "string" ? value : "")
    .trim()
    .replace(/\.pdf$/i, "")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/^\.+/, "")
    .replace(/\.+$/, "")
    .slice(0, 100);

  return `${stem || "document"}.pdf`;
}

function readJsonBody(request) {
  const contentType = (request.headers["content-type"] || "")
    .split(";", 1)[0]
    .trim()
    .toLowerCase();

  if (contentType !== "application/json") {
    throw new RequestError(415, "Send the HTML as application/json.");
  }

  return new Promise((resolve, reject) => {
    const chunks = [];
    let byteLength = 0;
    let tooLarge = false;

    request.on("data", (chunk) => {
      byteLength += chunk.length;
      if (byteLength > MAX_REQUEST_BYTES) {
        tooLarge = true;
        chunks.length = 0;
      } else if (!tooLarge) {
        chunks.push(chunk);
      }
    });

    request.on("end", () => {
      if (tooLarge) {
        reject(new RequestError(413, "HTML must be smaller than 2 MB."));
        return;
      }

      try {
        const value = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        if (!value || typeof value !== "object" || Array.isArray(value)) {
          throw new RequestError(400, "The request body must be a JSON object.");
        }
        resolve(value);
      } catch (error) {
        reject(
          error instanceof RequestError
            ? error
            : new RequestError(400, "The request body contains invalid JSON."),
        );
      }
    });

    request.on("error", reject);
  });
}

function sendText(response, statusCode, message) {
  const body = Buffer.from(message, "utf8");
  response.writeHead(statusCode, {
    "Cache-Control": "no-store",
    "Content-Length": body.length,
    "Content-Type": "text/plain; charset=utf-8",
    "X-Content-Type-Options": "nosniff",
  });
  response.end(body);
}

async function serveStaticFile(response, filePath, contentType) {
  const content = await fs.readFile(path.join(PROJECT_ROOT, filePath));
  response.writeHead(200, {
    "Cache-Control": "no-store",
    "Content-Length": content.length,
    "Content-Security-Policy":
      "default-src 'self'; connect-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
    "Content-Type": contentType,
    "X-Content-Type-Options": "nosniff",
  });
  response.end(content);
}

async function createPdf(request, response, browser) {
  const data = await readJsonBody(request);
  if (typeof data.html !== "string" || data.html.trim() === "") {
    throw new RequestError(400, "Provide HTML to convert.");
  }

  if (Buffer.byteLength(data.html, "utf8") > MAX_REQUEST_BYTES) {
    throw new RequestError(413, "HTML must be smaller than 2 MB.");
  }

  const page = await browser.newPage();
  let pdf;
  try {
    await page.setJavaScriptEnabled(false);
    await page.setContent(data.html, {
      timeout: 20000,
      waitUntil: "networkidle0",
    });
    pdf = await page.pdf({
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
    });
  } finally {
    await page.close();
  }

  const filename = normalizePdfFilename(data.filename);
  response.writeHead(200, {
    "Cache-Control": "no-store",
    "Content-Disposition": `attachment; filename="${filename}"`,
    "Content-Length": pdf.length,
    "Content-Type": "application/pdf",
    "X-Content-Type-Options": "nosniff",
  });
  response.end(pdf);
}

function createServer(browser) {
  return http.createServer((request, response) => {
    const requestUrl = new URL(request.url || "/", `http://${HOST}`);
    const staticFile = STATIC_FILES.get(requestUrl.pathname);

    const route = staticFile
      ? serveStaticFile(response, ...staticFile)
      : request.method === "POST" && requestUrl.pathname === "/api/pdf"
        ? createPdf(request, response, browser)
        : Promise.resolve().then(() => {
            if (requestUrl.pathname === "/api/pdf") {
              response.setHeader("Allow", "POST");
              sendText(response, 405, "Use POST to create a PDF.");
              return;
            }
            sendText(response, 404, "Not found.");
          });

    route.catch((error) => {
      const statusCode =
        Number.isInteger(error.statusCode) ? error.statusCode : 500;
      if (statusCode >= 500) {
        console.error("Request failed:", error);
      }
      if (response.headersSent) {
        response.destroy(error);
        return;
      }
      sendText(
        response,
        statusCode,
        statusCode >= 500
          ? "PDF generation failed. Check the terminal for details."
          : error.message,
      );
    });
  });
}

async function launchBrowser() {
  const args =
    process.getuid?.() === 0
      ? ["--no-sandbox", "--disable-setuid-sandbox"]
      : [];
  return puppeteer.launch({ args, headless: true });
}

async function start() {
  const port = Number(process.env.P_HTML_PORT || 3000);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error("P_HTML_PORT must be a valid port number.");
  }

  const browser = await launchBrowser();
  const server = createServer(browser);

  try {
    await new Promise((resolve, reject) => {
      const onError = (error) => {
        server.off("listening", onListening);
        reject(error);
      };
      const onListening = () => {
        server.off("error", onError);
        resolve();
      };

      server.once("error", onError);
      server.once("listening", onListening);
      server.listen(port, HOST);
    });
  } catch (error) {
    await browser.close();
    throw error;
  }

  const address = server.address();
  console.log(`p_html is ready at http://${HOST}:${address.port}`);
  console.log("Press Ctrl+C to stop.");

  const shutdown = async () => {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    await browser.close();
  };

  process.once("SIGINT", () => {
    shutdown().catch((error) => {
      console.error("Could not shut down cleanly:", error);
      process.exitCode = 1;
    });
  });
  process.once("SIGTERM", () => {
    shutdown().catch((error) => {
      console.error("Could not shut down cleanly:", error);
      process.exitCode = 1;
    });
  });
}

if (require.main === module) {
  start().catch((error) => {
    console.error("Could not start p_html:", error);
    process.exitCode = 1;
  });
}

module.exports = { createServer, launchBrowser, normalizePdfFilename };
