/** Sets the tab title and the description / Open Graph tags for the page being shown, and returns a function that puts the previous values back. */
function metaEl(attr: "name" | "property", key: string): HTMLMetaElement {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  return el;
}

export function setPageMeta(opts: { title: string; description: string }): () => void {
  const previousTitle = document.title;
  const targets: [HTMLMetaElement, string][] = [
    [metaEl("name", "description"), opts.description],
    [metaEl("property", "og:title"), opts.title],
    [metaEl("property", "og:description"), opts.description],
  ];
  const previous = targets.map(([el]) => el.getAttribute("content"));
  document.title = opts.title;
  targets.forEach(([el, v]) => el.setAttribute("content", v));
  return () => {
    document.title = previousTitle;
    targets.forEach(([el], i) =>
      previous[i] === null
        ? el.removeAttribute("content")
        : el.setAttribute("content", previous[i] as string)
    );
  };
}
