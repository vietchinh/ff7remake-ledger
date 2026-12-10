// Entry point: the only module that touches the page, events and files.
import { describeFile, SAVED_TIME_FORMAT, type FileInfo } from "./file-info.ts";
import { chapterLabel, readErrorMessage, requireSlotSave, type SlotSave } from "../core/save.ts";
import type { Layout } from "../features/choices/view.ts";
import {
  parseSpoilerScope, parseThemeChoice, readPreference, resolveTheme, storePreference, themeAttribute,
  type PreferenceStorage, type ThemeChoice, type ThemeName,
} from "./preferences.ts";
import { renderTab, saveSummary, tabFromHash, type Settings } from "./tabs.ts";

// The saved theme goes on first, before any other work, so a page set to Light
// or Dark flashes the system theme as briefly as possible. (The CSP allows no
// inline script in <head>, which could apply it before the first paint.)
const storage = pageStorage();
const theme = resolveTheme(readPreference(storage, "theme"), matchMedia("(prefers-color-scheme: dark)").matches);
setThemeAttribute(theme.attribute);

// Where storage is blocked, even reading localStorage throws; a choice then lasts this visit only.
function pageStorage(): PreferenceStorage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

function setThemeAttribute(attribute: ThemeName | null): void {
  const root = document.documentElement;
  if (attribute) root.dataset["theme"] = attribute;
  else delete root.dataset["theme"];
}

function chooseTheme(choice: ThemeChoice): void {
  setThemeAttribute(themeAttribute(choice));
  storePreference(storage, "theme", choice);
}

interface LoadedSave {
  readonly save: SlotSave;
  readonly file: FileInfo;
  readonly chapter: string | null;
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
  summary: pageElement("save-summary", HTMLElement),
  tabLinks: [...document.querySelectorAll<HTMLAnchorElement>("a[data-tab]")],
  layoutGroup: pageElement("layout-group", HTMLElement),
  layoutRadios: [...document.querySelectorAll<HTMLInputElement>('input[name="layout"]')],
  scopeRadios: [...document.querySelectorAll<HTMLInputElement>('input[name="spoiler-scope"]')],
  results: pageElement("results", HTMLElement),
  themeRadios: [...document.querySelectorAll<HTMLInputElement>('input[name="theme"]')],
};

// Anything but "timeline" is the mosaic, including "dropdowns", the old List layout a browser may restore.
const asLayout = (value: string | undefined): Layout => (value === "timeline" ? "timeline" : "mosaic");

const checkedValue = (radios: readonly HTMLInputElement[]): string | undefined => radios.find((radio) => radio.checked)?.value;

const currentSettings = (): Settings => ({
  spoilerScope: parseSpoilerScope(checkedValue(ui.scopeRadios)),
  layout: asLayout(checkedValue(ui.layoutRadios)),
});

// The loaded save, kept in memory only so tabs and switches can redraw it.
let loaded: LoadedSave | null = null;

const dateFormat = new Intl.DateTimeFormat(undefined, SAVED_TIME_FORMAT);

function showSummary(save: LoadedSave | null): void {
  ui.summary.replaceChildren(...(save ? saveSummary(save.file, save.chapter) : []));
  ui.summary.hidden = save === null;
}

function markTab(link: HTMLAnchorElement, isActive: boolean): void {
  link.classList.toggle("tab-active", isActive);
  link.setAttribute("aria-current", isActive ? "page" : "false");
}

// The one redraw, from the hash, the switches and the loaded save, after any of them changes.
function render({ focus = false }: { readonly focus?: boolean } = {}): void {
  const tab = tabFromHash(location.hash);
  ui.tabLinks.forEach((link) => { markTab(link, link.dataset["tab"] === tab); });
  ui.layoutGroup.hidden = tab !== "choices";
  showSummary(loaded);
  ui.results.replaceChildren(...renderTab(tab, loaded?.save ?? null, currentSettings()));
  if (focus) ui.results.focus();
}

// Switching layouts cross-fades where View Transitions exist; elsewhere it just swaps.
function withTransition(update: () => void): void {
  if ("startViewTransition" in document) document.startViewTransition(update);
  else update();
}

function showError(message: string): void {
  ui.errorText.textContent = message;
  ui.error.hidden = false;
}

async function handleFile(file: File): Promise<void> {
  try {
    // Read into memory only; the file is never stored or sent anywhere.
    const save = requireSlotSave(new Uint8Array(await file.arrayBuffer())); // before replacing what's shown
    loaded = { save, file: describeFile(file, dateFormat), chapter: chapterLabel(save) };
    ui.error.hidden = true;
    ui.dropZone.classList.add("is-compact");
    render({ focus: true });
  } catch (error) {
    showError(readErrorMessage(error));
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

interface RadioGroup {
  /** The option to check at start (a remembered choice); none leaves the page's own. */
  readonly checked?: string;
  readonly onChange: (value: string) => void;
}

// The three segmented controls (theme, spoiler scope, layout) are native radio groups.
function wireRadios(radios: readonly HTMLInputElement[], { checked, onChange }: RadioGroup): void {
  for (const radio of radios) {
    if (checked !== undefined) radio.checked = radio.value === checked;
    radio.addEventListener("change", () => { onChange(radio.value); });
  }
}

const chooseScope = (value: string): void => {
  storePreference(storage, "spoilerScope", parseSpoilerScope(value));
  render();
};

wireRadios(ui.themeRadios, { checked: theme.choice, onChange: (value) => { chooseTheme(parseThemeChoice(value)); } });
wireRadios(ui.scopeRadios, { checked: parseSpoilerScope(readPreference(storage, "spoilerScope")), onChange: chooseScope });
wireRadios(ui.layoutRadios, { onChange: () => { withTransition(() => { render(); }); } });
wireDropZone();
addEventListener("hashchange", () => { render(); });
render();
