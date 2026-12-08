// Entry point: the only module that touches the page, events and files.
import { buildPlayLogReport, SaveFormatError } from "./playlog-report.js";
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
  ui.dropZone.toggleAttribute("data-compact", true);
  ui.results.replaceChildren(...nodes);
  ui.results.hidden = false;
  ui.results.focus();
}

async function handleFile(file) {
  try {
    // Read into memory only; the file is never stored or sent anywhere.
    const report = buildPlayLogReport(new Uint8Array(await file.arrayBuffer()));
    showReport(renderReport(report, { name: file.name, modifiedText: formatDate(file.lastModified) }));
  } catch (error) {
    showError(error instanceof SaveFormatError ? error.message : `Couldn't read that file: ${error.message}`);
  }
}

function setDragging(isDragging) {
  ui.dropZone.toggleAttribute("data-dragging", isDragging);
}

function wireDropZone() {
  ui.input.addEventListener("change", () => ui.input.files[0] && handleFile(ui.input.files[0]));
  ["dragenter", "dragover"].forEach((type) =>
    ui.dropZone.addEventListener(type, (event) => { event.preventDefault(); setDragging(true); }));
  ["dragleave", "drop"].forEach((type) =>
    ui.dropZone.addEventListener(type, (event) => { event.preventDefault(); setDragging(false); }));
  ui.dropZone.addEventListener("drop", (event) => event.dataTransfer.files[0] && handleFile(event.dataTransfer.files[0]));
}

wireDropZone();
