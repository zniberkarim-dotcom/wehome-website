import { cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from "react";

/**
 * Ties a visible label to the one input it describes: the input gets an id (its own if it has one), the label uses it as htmlFor.
 * Only when the field holds a single input, select or textarea (or a component listed in controlTypes, which must accept an id); a group of buttons keeps a plain label (a wrapping <label> would
 * make a click on the text press the first button).
 */
export function useFieldControl(
  children: ReactNode,
  controlTypes: unknown[] = []
): { htmlFor: string | undefined; control: ReactNode } {
  const generated = useId();
  if (
    isValidElement(children) &&
    (controlTypes.includes(children.type) ||
      (typeof children.type === "string" && ["input", "select", "textarea"].includes(children.type)))
  ) {
    const el = children as ReactElement<{ id?: string }>;
    const id = el.props.id ?? generated;
    return { htmlFor: id, control: cloneElement(el, { id }) };
  }
  return { htmlFor: undefined, control: children };
}
