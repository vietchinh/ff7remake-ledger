// Entry point: the only module that touches the page, events and files.
import { describeFile, SAVED_TIME_FORMAT, type FileInfo } from "./file-info.ts";
import { chapterLabel, readErrorMessage, requireSlotSave, type SlotSave } from "../core/save.ts";
import type { Layout } from "../features/choices/view.ts";
import {
  parseSpoilerScope, parseThemeChoice, readPreference, resolveTheme, storePreference, themeAttribute,
  type PreferenceStorage, type ThemeChoice, type ThemeName,
} from "./preferences.ts";
import { canReread, droppedSave, pickSave, type Reread, type SaveSource } from "./save-source.ts";
import { renderTab, saveSummary, shownTabs, tabFromHash, tabLink, TABS, type Settings, type Tab } from "./tabs.ts";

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
  /** The file's own modification time, so an automatic refresh can skip an unchanged file. */
  readonly lastModified: number;
  readonly reread: Reread | null;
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
  saveBar: pageElement("save-bar", HTMLElement),
  summary: pageElement("save-summary", HTMLElement),
  refreshControls: pageElement("refresh-controls", HTMLElement),
  refreshButton: pageElement("refresh-save", HTMLButtonElement),
  refreshStatus: pageElement("refresh-status", HTMLElement),
  autoRefresh: pageElement("auto-refresh", HTMLInputElement),
  tabList: pageElement("tab-list", HTMLElement),
  layoutGroup: pageElement("layout-group", HTMLElement),
  layoutRadios: [...document.querySelectorAll<HTMLInputElement>('input[name="layout"]')],
  scopeRadios: [...document.querySelectorAll<HTMLInputElement>('input[name="spoiler-scope"]')],
  results: pageElement("results", HTMLElement),
  themeRadios: [...document.querySelectorAll<HTMLInputElement>('input[name="theme"]')],
};

// The mosaic is the default; only the Timeline radio picks the timeline.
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
  ui.saveBar.hidden = save === null;
  // Refresh is offered only where the browser can read the same file again.
  ui.refreshControls.hidden = !save?.reread;
}

// One link per tab, built once; the nav holds only the ones it offers.
const tabLinks: ReadonlyMap<Tab, HTMLAnchorElement> = new Map(TABS.map((tab) => [tab, tabLink(tab)]));

function markTab(link: HTMLAnchorElement, isActive: boolean): void {
  link.classList.toggle("tab-active", isActive);
  link.setAttribute("aria-current", isActive ? "page" : "false");
}

// A hidden tab's link leaves the DOM, so its name is nowhere on the page. The
// links are swapped only when the set changes, so a focused link keeps focus.
function showTabLinks(shown: readonly Tab[], active: Tab): void {
  const links = shown.flatMap((tab) => tabLinks.get(tab) ?? []);
  const current = [...ui.tabList.children];
  if (links.length !== current.length || links.some((link, index) => link !== current[index])) ui.tabList.replaceChildren(...links);
  links.forEach((link) => { markTab(link, link.dataset["tab"] === active); });
}

// The one redraw, from the hash, the switches and the loaded save, after any of them changes.
function render({ focus = false }: { readonly focus?: boolean } = {}): void {
  const save = loaded?.save ?? null;
  const settings = currentSettings();
  const shown = shownTabs(save, settings.spoilerScope);
  const tab = tabFromHash(location.hash, shown);
  // A route the nav doesn't offer (a hidden tab, an unknown one) is replaced by
  // the one shown, without a new history entry.
  if (location.hash && location.hash !== `#/${tab}`) history.replaceState(null, "", `#/${tab}`);
  showTabLinks(shown, tab);
  ui.layoutGroup.hidden = tab !== "choices";
  showSummary(loaded);
  ui.results.replaceChildren(...renderTab(tab, save, settings));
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

/** Shows the save; false when it can't be read (the error is on the page instead). */
async function loadSave({ file, reread }: SaveSource, { focus }: { readonly focus: boolean }): Promise<boolean> {
  try {
    // Read into memory only; the file is never stored or sent anywhere.
    const save = requireSlotSave(new Uint8Array(await file.arrayBuffer())); // before replacing what's shown
    loaded = { save, file: describeFile(file, dateFormat), chapter: chapterLabel(save), lastModified: file.lastModified, reread };
    ui.error.hidden = true;
    ui.dropZone.classList.add("is-compact");
    render({ focus });
    return true;
  } catch (error) {
    showError(readErrorMessage(error));
    return false;
  }
}

// The save as it is on disk now; none when it still has the modification
// time given (a redraw would close every row the reader has open).
async function rereadSave(reread: Reread, unlessModifiedAt: number | null): Promise<SaveSource | undefined> {
  const file = await reread();
  return file.lastModified === unlessModifiedAt ? undefined : { file, reread };
}

type RefreshState = "idle" | "busy" | "done";
const REFRESH_STATUS: Readonly<Record<RefreshState, string>> = { idle: "", busy: "Reading the save again", done: "Save refreshed" };
// The spinner stays long enough to be seen (a reread takes milliseconds), the check a moment longer.
const SPIN_MS = 500;
const DONE_MS = 1500;

const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

// Screen readers hear a click's outcome, not every 30-second tick.
function showRefreshState(state: RefreshState, { announce }: { readonly announce: boolean }): void {
  ui.refreshButton.dataset["state"] = state;
  ui.refreshButton.ariaBusy = String(state === "busy");
  if (announce) ui.refreshStatus.textContent = REFRESH_STATUS[state];
}

// Every refresh, clicked or timed, spins while it reads and ticks once done.
// The timer redraws only a changed file, so open rows stay open.
async function refresh({ onlyIfChanged }: { readonly onlyIfChanged: boolean }): Promise<void> {
  if (!loaded?.reread) return;
  const announce = { announce: !onlyIfChanged };
  showRefreshState("busy", announce);
  const pending = openSource(rereadSave(loaded.reread, onlyIfChanged ? loaded.lastModified : null), { focus: false });
  const [isRead] = await Promise.all([pending, pause(SPIN_MS)]);
  showRefreshState(isRead ? "done" : "idle", announce);
  if (!isRead) return;
  await pause(DONE_MS);
  // A newer refresh may be spinning by now; leave it be.
  if (ui.refreshButton.dataset["state"] === "done") showRefreshState("idle", announce);
}

const AUTO_REFRESH_MS = 30_000;
let autoRefreshTimer: ReturnType<typeof setInterval> | undefined;

const autoRefreshTick = (): void => { void refresh({ onlyIfChanged: true }); };

// Switching it on checks once straight away, then every 30 seconds.
function setAutoRefresh(isOn: boolean): void {
  clearInterval(autoRefreshTimer);
  autoRefreshTimer = undefined;
  if (!isOn) return;
  autoRefreshTick();
  autoRefreshTimer = setInterval(autoRefreshTick, AUTO_REFRESH_MS);
}

function setDragging(isDragging: boolean): void {
  ui.dropZone.classList.toggle("is-dragging", isDragging);
}

// A picked, dropped or reread save (none: nothing new to show); false only
// when it failed. Errors show on the page, so event handlers needn't wait on this.
async function openSource(pending: Promise<SaveSource | undefined>, options: { readonly focus: boolean }): Promise<boolean> {
  try {
    const source = await pending;
    return source ? await loadSave(source, options) : true;
  } catch (error) {
    showError(readErrorMessage(error));
    return false;
  }
}

function wireDropZone(): void {
  ui.input.addEventListener("change", () => {
    const file = ui.input.files?.[0];
    // Clear the input so choosing the same file again (after a new save) fires "change".
    ui.input.value = "";
    if (file) void loadSave({ file, reread: null }, { focus: true });
  });
  // Where the browser can read the file again, its own picker replaces the
  // file input (a click on the input bubbles here too, so the keyboard is covered).
  if (canReread) ui.dropZone.addEventListener("click", (event) => { event.preventDefault(); void openSource(pickSave(), { focus: true }); });
  for (const type of ["dragenter", "dragover"]) {
    ui.dropZone.addEventListener(type, (event) => { event.preventDefault(); setDragging(true); });
  }
  for (const type of ["dragleave", "drop"]) {
    ui.dropZone.addEventListener(type, (event) => { event.preventDefault(); setDragging(false); });
  }
  ui.dropZone.addEventListener("drop", (event) => { void openSource(droppedSave(event.dataTransfer), { focus: true }); });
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
ui.refreshButton.addEventListener("click", () => { void refresh({ onlyIfChanged: false }); });
ui.autoRefresh.addEventListener("change", () => { setAutoRefresh(ui.autoRefresh.checked); });
addEventListener("hashchange", () => { render(); });
render();
