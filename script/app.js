"use strict";

const form = document.getElementById("pdf-form");
const htmlInput = document.getElementById("html-source");
const filenameInput = document.getElementById("filename");
const convertButton = document.getElementById("convert-button");
const status = document.getElementById("status");

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  convertButton.disabled = true;
  status.textContent = "Rendering your PDF…";

  try {
    const response = await fetch("/api/pdf", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        filename: filenameInput.value,
        html: htmlInput.value,
      }),
    });

    if (!response.ok) {
      throw new Error(await response.text());
    }

    const pdf = await response.blob();
    const downloadUrl = URL.createObjectURL(pdf);
    const link = document.createElement("a");
    const disposition = response.headers.get("Content-Disposition") || "";
    const filename = disposition.match(/filename="([^"]+)"/)?.[1] || "document.pdf";

    link.href = downloadUrl;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
    status.textContent = `Downloaded ${filename}.`;
  } catch (error) {
    status.textContent = error.message || "PDF generation failed. Please try again.";
  } finally {
    convertButton.disabled = false;
  }
});
