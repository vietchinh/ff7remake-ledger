// Entry point: the only module that touches the page, events and files.
import { buildPlayLogReport, SaveFormatError } from "./playlog-report.ts";
import { renderReport, type Child } from "./view.ts";

/** The element with this id in index.html, checked to be of the expected kind. */
function requireElement<T extends HTMLElement>(id: string, kind: new () => T): T {
  const element = document.querySelector(`#${id}`);
  if (!(element instanceof kind)) throw new TypeError(`index.html has no #${id} of the expected kind.`);
  return element;
}

const ui = {
  dropZone: requireElement("drop-zone", HTMLElement),
  input: requireElement("save-input", HTMLInputElement),
  error: requireElement("error", HTMLElement),
  errorText: requireElement("error-text", HTMLElement),
  results: requireElement("results", HTMLElement),
};

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

function showError(message: string): void {
  ui.errorText.textContent = message;
  ui.error.hidden = false;
  ui.results.hidden = true;
}

function showReport(nodes: readonly Child[]): void {
  ui.error.hidden = true;
  ui.dropZone.toggleAttribute("data-compact", true);
  ui.results.replaceChildren(...nodes);
  ui.results.hidden = false;
  ui.results.focus();
}

const errorMessage = (error: unknown): string =>
  error instanceof SaveFormatError ? error.message : `Couldn't read that file: ${error instanceof Error ? error.message : String(error)}`;

async function handleFile(file: File): Promise<void> {
  try {
    // Read into memory only; the file is never stored or sent anywhere.
    const report = buildPlayLogReport(new Uint8Array(await file.arrayBuffer()));
    showReport(renderReport(report, { name: file.name, modifiedText: dateFormat.format(file.lastModified) }));
  } catch (error) {
    showError(errorMessage(error));
  }
}

function handleFirstFile(files: FileList | null | undefined): void {
  const file = files?.[0];
  if (file) void handleFile(file);
}

function setDragging(isDragging: boolean): void {
  ui.dropZone.toggleAttribute("data-dragging", isDragging);
}

function wireDropZone(): void {
  ui.input.addEventListener("change", () => { handleFirstFile(ui.input.files); });
  ["dragenter", "dragover"].forEach((type) => {
    ui.dropZone.addEventListener(type, (event) => { event.preventDefault(); setDragging(true); });
  });
  ["dragleave", "drop"].forEach((type) => {
    ui.dropZone.addEventListener(type, (event) => { event.preventDefault(); setDragging(false); });
  });
  ui.dropZone.addEventListener("drop", (event) => { handleFirstFile(event.dataTransfer?.files); });
}

wireDropZone();
