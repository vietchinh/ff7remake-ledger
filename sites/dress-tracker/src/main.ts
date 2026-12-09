// Entry point: the only module that touches the page, events and files.
import { buildDressReport, SaveFormatError } from "./dress-report.ts";
import { renderReport } from "./view.ts";

function requireElement<T extends HTMLElement>(id: string, type: new () => T): T {
  const node = document.querySelector(`#${id}`);
  if (!(node instanceof type)) throw new TypeError(`index.html has no ${type.name} #${id}`);
  return node;
}

const ui = {
  dropZone: requireElement("drop-zone", HTMLLabelElement),
  input: requireElement("save-input", HTMLInputElement),
  error: requireElement("error", HTMLDivElement),
  errorText: requireElement("error-text", HTMLSpanElement),
  results: requireElement("results", HTMLElement),
};

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

function showError(message: string): void {
  ui.errorText.textContent = message;
  ui.error.hidden = false;
  ui.results.hidden = true;
}

function showReport(nodes: readonly Node[]): void {
  ui.error.hidden = true;
  ui.dropZone.classList.add("is-compact");
  ui.results.replaceChildren(...nodes);
  ui.results.hidden = false;
  ui.results.focus();
}

function readErrorMessage(error: unknown): string {
  if (error instanceof SaveFormatError) return error.message;
  return `Couldn't read that file: ${error instanceof Error ? error.message : String(error)}`;
}

async function handleFile(file: File): Promise<void> {
  try {
    // Read into memory only; the file is never stored or sent anywhere.
    const report = buildDressReport(new Uint8Array(await file.arrayBuffer()));
    showReport(renderReport(report, { name: file.name, modifiedText: dateFormat.format(file.lastModified) }));
  } catch (error) {
    showError(readErrorMessage(error));
  }
}

/** Loads the first file, if any; handleFile reports its own errors, so nothing is left to await. */
function handleFirstFile(files: FileList | null | undefined): void {
  const file = files?.[0];
  if (file) void handleFile(file);
}

function setDragging(isDragging: boolean): void {
  ui.dropZone.classList.toggle("is-dragging", isDragging);
}

function wireDropZone(): void {
  ui.input.addEventListener("change", () => { handleFirstFile(ui.input.files); });
  for (const type of ["dragenter", "dragover"]) {
    ui.dropZone.addEventListener(type, (event) => { event.preventDefault(); setDragging(true); });
  }
  for (const type of ["dragleave", "drop"]) {
    ui.dropZone.addEventListener(type, (event) => { event.preventDefault(); setDragging(false); });
  }
  ui.dropZone.addEventListener("drop", (event) => { handleFirstFile(event.dataTransfer?.files); });
}

wireDropZone();
