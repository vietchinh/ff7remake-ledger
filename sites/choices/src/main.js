// Entry point: the only module that touches the page, events and files.
import { buildChoiceReport, buildFullMap, SaveFormatError } from "./choice-report.js";
import { renderReport } from "./view.js";

const ui = {
  dropZone: document.getElementById("drop-zone"),
  input: document.getElementById("save-input"),
  error: document.getElementById("error"),
  errorText: document.getElementById("error-text"),
  results: document.getElementById("results"),
  showAll: document.getElementById("show-all"),
  layoutRadios: [...document.querySelectorAll('input[name="layout"]')],
};

const selectedLayout = () => ui.layoutRadios.find((radio) => radio.checked)?.value ?? "dropdowns";

// The loaded save, kept in memory only so the spoiler switch can re-render it.
let loaded = null; // { bytes: Uint8Array, file: { name, modifiedText } }

const formatDate = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format;

function showError(message) {
  ui.errorText.textContent = message;
  ui.error.hidden = false;
  ui.results.hidden = true;
}

function showReport(nodes, { focus }) {
  ui.error.hidden = true;
  ui.results.replaceChildren(...nodes);
  ui.results.hidden = false;
  if (focus) ui.results.focus();
}

function hideReport() {
  ui.results.replaceChildren();
  ui.results.hidden = true;
}

// Draws whatever the current state calls for: the save (spoiler-safe or full),
// the full map without a save, or nothing.
function render({ focus = false } = {}) {
  const showAll = ui.showAll.checked;
  const options = { layout: selectedLayout() };
  if (loaded) {
    showReport(renderReport(buildChoiceReport(loaded.bytes, { showAll }), loaded.file, options), { focus });
  } else if (showAll) {
    showReport(renderReport(buildFullMap(), null, options), { focus });
  } else {
    hideReport();
  }
}

async function handleFile(file) {
  try {
    // Read into memory only; the file is never stored or sent anywhere.
    const bytes = new Uint8Array(await file.arrayBuffer());
    buildChoiceReport(bytes); // validates before replacing what's shown
    loaded = { bytes, file: { name: file.name, modifiedText: formatDate(file.lastModified) } };
    ui.dropZone.classList.add("is-compact");
    render({ focus: true });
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
ui.showAll.addEventListener("change", () => render());
// Switching layouts cross-fades where View Transitions exist; elsewhere it just swaps.
function withTransition(update) {
  if (document.startViewTransition) document.startViewTransition(update);
  else update();
}
ui.layoutRadios.forEach((radio) => radio.addEventListener("change", () => withTransition(() => render())));
