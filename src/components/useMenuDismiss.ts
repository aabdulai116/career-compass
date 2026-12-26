"use client";

import { useEffect, type RefObject } from "react";

/**
 * Close a dropdown on a click outside it or on Escape.
 *
 * Extracted when the account menu needed exactly what the theme menu already
 * did. Two copies of this would be two places to get the cleanup wrong, and
 * a listener left attached after unmount is a leak that only shows up as a
 * menu that will not open on the third try.
 *
 * mousedown rather than click, so a drag that starts outside and ends inside
 * still closes it, and so the menu is gone before the click lands on whatever
 * is underneath.
 */
export const useMenuDismiss = (
  open: boolean,
  root: RefObject<HTMLElement | null>,
  close: () => void,
): void => {
  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: MouseEvent): void => {
      if (!root.current?.contains(event.target as Node)) close();
    };
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") close();
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, root, close]);
};
