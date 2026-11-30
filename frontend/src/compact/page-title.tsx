import {
  Children,
  createContext,
  isValidElement,
  useContext,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

export const PageTitleTarget = createContext<HTMLDivElement | null>(null);

// Keep the title owned by its page (including dynamic hotel names), but render
// it in the persistent navbar. Unmounting a page also removes its title.
export default function PageTitle({ children }: { children: ReactNode }) {
  const target = useContext(PageTitleTarget);
  // Page subtitles are omitted consistently across the Compact navbar.
  const title = Children.toArray(children).filter(
    (child) => !(isValidElement(child) && child.type === "p"),
  );
  return target ? createPortal(title, target) : null;
}
