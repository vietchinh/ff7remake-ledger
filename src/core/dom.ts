// Detached DOM building for every view. Creates nodes; never touches the live page.

/** A child of a built node: a node, or text ("" adds an empty text node, as Node.append does). */
export type Child = Node | string;

export interface ElementOptions {
  readonly className?: string;
  readonly text?: string;
  readonly attrs?: Readonly<Record<string, string>>;
}

const SVG_NS = "http://www.w3.org/2000/svg";

export function el<Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag, { className, text, attrs }: ElementOptions = {}, children: readonly Child[] = [],
): HTMLElementTagNameMap[Tag] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  Object.entries(attrs ?? {}).forEach(([name, value]) => { node.setAttribute(name, value); });
  node.append(...children);
  return node;
}

/** A 24 x 24 decorative icon (hidden from screen readers) drawing one path in the text colour. */
export function svgIcon(pathData: string, className: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", className);
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("d", pathData);
  path.setAttribute("fill", "currentColor");
  svg.append(path);
  return svg;
}
