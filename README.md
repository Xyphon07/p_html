# p_html

A local HTML-to-PDF converter. Paste HTML into the editor and download a PDF rendered by Chromium through Puppeteer.

## Requirements

- Node.js 22.12 or newer
- npm

## Run

```sh
./p_html_run.sh
```

The first run installs the locked dependencies and Puppeteer's Chromium browser. Then open the address printed in the terminal (by default, <http://127.0.0.1:3000>).

If npm reports that Puppeteer's install script was blocked, approve it and install its browser once:

```sh
npm install-scripts approve puppeteer
npm rebuild puppeteer
```

You can also start it manually:

```sh
npm ci
npm start
```

Paste a complete HTML document, optionally change the PDF filename, and select **Download PDF**. The app serves only on the local machine. JavaScript in submitted HTML is disabled during rendering; HTML and CSS are supported.

## Tests

```sh
npm test
```