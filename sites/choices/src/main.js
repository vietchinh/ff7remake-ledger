// Entry point: the only module that touches the page, events and files.
import { buildChoiceReport, SaveFormatError } from "./choice-report.js";
import { renderReport } from "./view.js";

const ui = {
  dropZone: document.getElementById("drop-zone"),
  input: document.getElementById("save-input"),
  error: document.getElementById("error"),
  errorText: document.getElementById("error-text"),
  results: document.getElementById("results"),
};

const formatDate = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format;

function showError(message) {
  ui.errorText.textContent = message;
  ui.error.hidden = false;
  ui.results.hidden = true;
}

function showReport(nodes) {
  ui.error.hidden = true;
  ui.dropZone.classList.add("is-compact");
  ui.results.replaceChildren(...nodes);
  ui.results.hidden = false;
  ui.results.focus();
}

async function handleFile(file) {
  try {
    // Read into memory only; the file is never stored or sent anywhere.
    const report = buildChoiceReport(new Uint8Array(await file.arrayBuffer()));
    showReport(renderReport(report, { name: file.name, modifiedText: formatDate(file.lastModified) }));
  } catch (error) {
    showError(error instanceof SaveFormatError ? error.message : `Couldn't read that file: ${error.message}`);
  }
}

function setDragging(isDragging) {
  ui.dropZone.classList.toggle("is-dragging", isDragging);
}

function wireDropZone() {
  ui.input.addEventListener("change", () => {
    const file = ui.input.files[0];
    // Clear the input so choosing the same file again (after a new save) fires "change".
    ui.input.value = "";
    if (file) handleFile(file);
  });
  ["dragenter", "dragover"].forEach((type) =>
    ui.dropZone.addEventListener(type, (event) => { event.preventDefault(); setDragging(true); }));
  ["dragleave", "drop"].forEach((type) =>
    ui.dropZone.addEventListener(type, (event) => { event.preventDefault(); setDragging(false); }));
  ui.dropZone.addEventListener("drop", (event) => event.dataTransfer.files[0] && handleFile(event.dataTransfer.files[0]));
}

wireDropZone();
