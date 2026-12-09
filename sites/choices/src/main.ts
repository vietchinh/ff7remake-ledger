// Entry point: the only module that touches the page, events and files.
import { buildChoiceReport, buildFullMap, requireSlotSave, SaveFormatError, type ChoiceReport, type SlotSave } from "./choice-report.ts";
import { renderReport, type FileInfo, type Layout } from "./view.ts";

interface LoadedSave {
  readonly bytes: SlotSave;
  readonly file: FileInfo;
}

interface Shown {
  readonly report: ChoiceReport;
  readonly file: FileInfo | null;
}

// The page's own elements; index.html always has them, so a miss is a broken page.
function pageElement<T extends HTMLElement>(id: string, type: new () => T): T {
  const node = document.querySelector(`#${id}`);
  if (!(node instanceof type)) throw new TypeError(`index.html has no <${type.name}> #${id}.`);
  return node;
}

const ui = {
  dropZone: pageElement("drop-zone", HTMLElement),
  input: pageElement("save-input", HTMLInputElement),
  error: pageElement("error", HTMLElement),
  errorText: pageElement("error-text", HTMLElement),
  results: pageElement("results", HTMLElement),
  showAll: pageElement("show-all", HTMLInputElement),
  layoutRadios: [...document.querySelectorAll<HTMLInputElement>('input[name="layout"]')],
};

const asLayout = (value: string | undefined): Layout => (value === "timeline" ? "timeline" : "dropdowns");

const selectedLayout = (): Layout => asLayout(ui.layoutRadios.find((radio) => radio.checked)?.value);

// The loaded save, kept in memory only so the switches can re-render it.
let loaded: LoadedSave | null = null;

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
const formatDate = (time: number): string => dateFormat.format(time);

/**
 * What to draw: the save (spoiler-safe or full), the full map without a save,
 * or nothing (null).
 */
function reportToShow(save: LoadedSave | null, showAll: boolean): Shown | null {
  if (save) return { report: buildChoiceReport(save.bytes, { showAll }), file: save.file };
  return showAll ? { report: buildFullMap(), file: null } : null;
}

function showError(message: string): void {
  ui.errorText.textContent = message;
  ui.error.hidden = false;
  ui.results.hidden = true;
}

function showReport(nodes: readonly Node[], { focus }: { readonly focus: boolean }): void {
  ui.error.hidden = true;
  ui.results.replaceChildren(...nodes);
  ui.results.hidden = false;
  if (focus) ui.results.focus();
}

function hideReport(): void {
  ui.results.replaceChildren();
  ui.results.hidden = true;
}

function render({ focus = false }: { readonly focus?: boolean } = {}): void {
  const shown = reportToShow(loaded, ui.showAll.checked);
  if (shown) showReport(renderReport(shown.report, shown.file, { layout: selectedLayout() }), { focus });
  else hideReport();
}

// Switching layouts cross-fades where View Transitions exist; elsewhere it just swaps.
function withTransition(update: () => void): void {
  if ("startViewTransition" in document) document.startViewTransition(update);
  else update();
}

const errorMessage = (error: unknown): string => {
  if (error instanceof SaveFormatError) return error.message;
  return `Couldn't read that file: ${error instanceof Error ? error.message : String(error)}`;
};

async function handleFile(file: File): Promise<void> {
  try {
    // Read into memory only; the file is never stored or sent anywhere.
    const bytes = requireSlotSave(new Uint8Array(await file.arrayBuffer())); // before replacing what's shown
    loaded = { bytes, file: { name: file.name, modifiedText: formatDate(file.lastModified) } };
    ui.dropZone.classList.add("is-compact");
    render({ focus: true });
  } catch (error) {
    showError(errorMessage(error));
  }
}

function setDragging(isDragging: boolean): void {
  ui.dropZone.classList.toggle("is-dragging", isDragging);
}

// handleFile reports its own errors on the page, so nothing waits on it.
const openFile = (file: File | undefined): void => {
  if (file) void handleFile(file);
};

function wireDropZone(): void {
  ui.input.addEventListener("change", () => {
    const file = ui.input.files?.[0];
    // Clear the input so choosing the same file again (after a new save) fires "change".
    ui.input.value = "";
    openFile(file);
  });
  for (const type of ["dragenter", "dragover"]) {
    ui.dropZone.addEventListener(type, (event) => { event.preventDefault(); setDragging(true); });
  }
  for (const type of ["dragleave", "drop"]) {
    ui.dropZone.addEventListener(type, (event) => { event.preventDefault(); setDragging(false); });
  }
  ui.dropZone.addEventListener("drop", (event) => { openFile(event.dataTransfer?.files[0]); });
}

wireDropZone();
ui.showAll.addEventListener("change", () => { render(); });
for (const radio of ui.layoutRadios) radio.addEventListener("change", () => { withTransition(() => { render(); }); });
