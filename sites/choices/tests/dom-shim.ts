// The smallest `document` that src/view.ts needs, so tests can render the
// report and read it back as text without a browser or jsdom.
type ShimChild = ShimElement | string;

const BLOCKS = new Set(["P", "LI", "H3", "SUMMARY", "SECTION", "DETAILS", "DIV", "UL", "OL"]);

const textOf = (child: ShimChild): string => (typeof child === "string" ? child : child.textContent);

class ShimElement {
  readonly tagName: string;
  className = "";
  readonly attributes: Record<string, string> = {};
  children: ShimChild[] = [];

  constructor(tagName: string) {
    this.tagName = tagName.toUpperCase();
  }

  setAttribute(name: string, value: unknown): void { this.attributes[name] = String(value); }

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
  Object.assign(globalThis, { document: { createElement: (tag: string) => new ShimElement(tag) } });
}

// view.ts is typed against the real DOM; under the shim its nodes are ShimElements.
const asShim = (node: Node): ShimElement => {
  if (!(node instanceof ShimElement)) throw new TypeError("renderedText needs nodes built under installDocumentShim()");
  return node;
};

/** The rendered page text, one block per line. */
export const renderedText = (nodes: readonly Node[]): string => nodes.map(asShim).flatMap((node) => node.lines).join("\n");
