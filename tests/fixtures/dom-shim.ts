// The smallest `document` the views in src/features need, so tests can render
// a report and read it back as text without a browser or jsdom.
type ShimChild = ShimElement | string;

/** The part of an event the views read. */
export interface ShimEvent {
  readonly key: string;
  preventDefault: () => void;
}

// The element focus() was last called on.
const focusState: { current: ShimElement | null } = { current: null };

const BLOCKS = new Set(["P", "LI", "H3", "SUMMARY", "SECTION", "DETAILS", "DIV", "UL", "OL", "BUTTON"]);

const textOf = (child: ShimChild): string => (typeof child === "string" ? child : child.textContent);

class ShimElement {
  readonly tagName: string;
  className = "";
  attributes: Record<string, string> = {};
  children: ShimChild[] = [];
  /** CSSOM custom properties (the outfits' progress rings); not part of the text. */
  readonly style = { setProperty: (): void => undefined };
  /** Event listeners by type, for tests that act on the mosaic (dispatch). */
  readonly listeners = new Map<string, ((event: ShimEvent) => void)[]>();

  /** classList over className, enough for add and remove. */
  readonly classList = {
    add: (...names: string[]): void => { this.className = [...new Set([...this.classNames, ...names])].join(" "); },
    remove: (...names: string[]): void => { this.className = this.classNames.filter((name) => !names.includes(name)).join(" "); },
    contains: (name: string): boolean => this.classNames.includes(name),
  };

  constructor(tagName: string) {
    this.tagName = tagName.toUpperCase();
  }

  get classNames(): string[] { return this.className.split(" ").filter(Boolean); }

  setAttribute(name: string, value: unknown): void { this.attributes[name] = String(value); }

  getAttribute(name: string): string | null { return this.attributes[name] ?? null; }

  toggleAttribute(name: string, force: boolean): void {
    const kept = Object.entries(this.attributes).filter(([key]) => key !== name);
    this.attributes = Object.fromEntries(force ? [...kept, [name, ""] as const] : kept);
  }

  addEventListener(type: string, listener: (event: ShimEvent) => void): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }

  focus(): void { focusState.current = this; }

  scrollIntoView(): void { /* no layout here */ }

  append(...nodes: ShimChild[]): void { this.children.push(...nodes); }

  set textContent(text: unknown) { this.children = [String(text)]; }

  get textContent(): string {
    return this.children.map(textOf).join("");
  }

  /** Text of this element, with block-level children on their own lines. */
  get lines(): string[] {
    const own: string[] = [];
    let inline = "";
    for (const child of this.children) {
      if (typeof child === "string" || !BLOCKS.has(child.tagName)) {
        inline += textOf(child);
      } else {
        if (inline) own.push(inline);
        inline = "";
        own.push(...child.lines);
      }
    }
    if (inline) own.push(inline);
    return own;
  }
}

export function installDocumentShim(): void {
  Object.assign(globalThis, {
    document: { createElement: (tag: string) => new ShimElement(tag), createElementNS: (_ns: string, tag: string) => new ShimElement(tag) },
  });
}

// The views are typed against the real DOM; under the shim their nodes are ShimElements.
const asShim = (node: Node | string): ShimElement | string => {
  if (typeof node === "string") return node;
  if (!(node instanceof ShimElement)) throw new TypeError("renderedText needs nodes built under installDocumentShim()");
  return node;
};

/** The rendered page text, one block per line. */
export const renderedText = (nodes: readonly (Node | string)[]): string =>
  nodes.map(asShim).flatMap((node) => (typeof node === "string" ? node : node.lines)).join("\n");

const descendants = (node: ShimElement): ShimElement[] =>
  [node, ...node.children.flatMap((child) => (typeof child === "string" ? [] : descendants(child)))];

/** Every value of one attribute in the rendered nodes, in document order (e.g. each link's href). */
export const attributeValues = (nodes: readonly (Node | string)[], name: string): string[] =>
  elements(nodes)
    .map((element) => element.attributes[name])
    .filter((value) => value !== undefined);

/** Every element in the rendered nodes, in document order. */
export const elements = (nodes: readonly (Node | string)[]): ShimElement[] =>
  nodes.map(asShim).flatMap((node) => (typeof node === "string" ? [] : descendants(node)));

/** Calls an element's listeners for one event type, as a click or key press would. */
export function dispatch(element: ShimElement, type: string, key = ""): void {
  const event: ShimEvent = { key, preventDefault: () => { /* nothing to prevent here */ } };
  const listeners = element.listeners.get(type) ?? [];
  listeners.forEach((listener) => { listener(event); });
}

/** The element focus() was last called on. */
export const focusedElement = (): ShimElement | null => focusState.current;

export type { ShimElement };
