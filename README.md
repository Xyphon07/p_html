# p_html

A local HTML-to-PDF converter. Paste HTML into the editor and download a PDF rendered by Chromium through Puppeteer.

## Run

```bash
./p_html_run.sh
```

The launcher downloads Node.js 24.20.0 into the ignored `node_env/` directory on first run, installs the locked dependencies and Puppeteer's Chromium browser, then starts the app. It supports Linux x64/ARM64 and macOS x64/ARM64. Open the address printed in the terminal (by default, <http://127.0.0.1:3000>).

If port 3000 is already in use, choose another local port with `P_HTML_PORT`:

```bash
P_HTML_PORT=8080 ./p_html_run.sh
```

You can override the bundled Node.js version with `NODE_VERSION`:

```bash
NODE_VERSION=24.20.0 ./p_html_run.sh
```

Alternatively, use a system Node.js 22.12 or newer:

```bash
npm ci
npm start
```

Paste a complete HTML document, optionally change the PDF filename, and select **Download PDF**. The app serves only on the local machine. JavaScript in submitted HTML is disabled during rendering; HTML and CSS are supported.

## Tests

```sh
npm test
```