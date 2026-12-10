import { Fragment, isValidElement, type ReactElement, type ReactNode } from "react";

/**
 * SVG markup from a tree of SVG elements and hook-free function components (the scene's sprites, `CampSceneSvg`,
 * `LogoSprite`), for pictures drawn outside React's renderer: the Open Graph image (`src/app/opengraph-image.tsx`)
 * hands the markup to `ImageResponse` as an image. A component that uses hooks can't be drawn this way.
 */

/** SVG attributes that keep their capitals; every other camelCase prop becomes kebab-case (`shapeRendering`). */
const CAMEL_ATTRIBUTES = new Set(["viewBox", "preserveAspectRatio", "gradientUnits", "gradientTransform", "patternUnits", "patternTransform", "spreadMethod", "stdDeviation"]);

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const kebab = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const attributeName = (name: string) => (name === "className" ? "class" : CAMEL_ATTRIBUTES.has(name) || name.startsWith("aria-") || name.startsWith("data-") ? name : kebab(name));

function styleText(style: Record<string, unknown>) {
  return Object.entries(style)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => `${kebab(k)}:${String(v)}`)
    .join(";");
}

export function svgMarkup(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return escape(String(node));
  if (Array.isArray(node)) return node.map(svgMarkup).join("");
  if (!isValidElement(node)) throw new Error("svgMarkup draws elements only");
  const { type, props } = node as ReactElement<Record<string, unknown> & { children?: ReactNode }>;
  if (type === Fragment) return svgMarkup(props.children);
  if (typeof type === "function") return svgMarkup((type as (p: typeof props) => ReactNode)(props));
  if (typeof type !== "string") throw new Error("svgMarkup draws SVG elements and function components only");
  const attributes = Object.entries(props)
    .filter(([k, v]) => k !== "children" && v !== undefined && v !== null && v !== false && typeof v !== "function")
    .map(([k, v]) => (k === "style" ? (typeof v === "object" ? `style="${escape(styleText(v as Record<string, unknown>))}"` : "") : `${attributeName(k)}="${escape(v === true ? "" : String(v))}"`))
    .filter(Boolean);
  return `<${type}${attributes.length ? ` ${attributes.join(" ")}` : ""}>${svgMarkup(props.children)}</${type}>`;
}
