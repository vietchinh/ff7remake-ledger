// The smallest `document` that src/view.js needs, so tests can render the
// report and read it back as text without a browser or jsdom.
class ShimElement {
  constructor(tagName) {
    this.tagName = tagName.toUpperCase();
    this.className = "";
    this.attributes = {};
    this.children = [];
  }

  setAttribute(name, value) { this.attributes[name] = String(value); }

  append(...nodes) { this.children.push(...nodes); }

  set textContent(text) { this.children = [String(text)]; }

  get textContent() {
    return this.children.map((child) => (typeof child === "string" ? child : child.textContent)).join("");
  }

  /** Text of this element, with block-level children on their own lines. */
  get lines() {
    const blocks = new Set(["P", "LI", "H3", "SUMMARY", "SECTION", "DETAILS", "DIV", "UL", "OL"]);
    const own = [];
    let inline = "";
    for (const child of this.children) {
      if (typeof child === "string" || !blocks.has(child.tagName)) {
        inline += typeof child === "string" ? child : child.textContent;
      } else {
        if (inline) own.push(inline), (inline = "");
        own.push(...child.lines);
      }
    }
    if (inline) own.push(inline);
    return own;
  }
}

export function installDocumentShim() {
  globalThis.document = { createElement: (tag) => new ShimElement(tag) };
}

/** @param {ShimElement[]} nodes @returns {string} the rendered page text, one block per line */
export const renderedText = (nodes) => nodes.flatMap((node) => node.lines).join("\n");
