"use client";

import { useEffect } from "react";

export function useKeyboardViewport() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const root = document.documentElement;
    let tallest = vv.height;

    const update = () => {
      if (vv.scale > 1.01) return;
      tallest = Math.max(tallest, vv.height);
      const below = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      const open = tallest - vv.height > 150;
      root.style.setProperty("--app-height", `${vv.height}px`);
      root.style.setProperty("--ayo-bottom", open ? `${below + 8}px` : "6rem");
      root.style.setProperty("--ayo-max", open ? `${vv.height - 16}px` : "calc(100dvh - 8rem)");
      root.dataset.keyboard = open ? "open" : "closed";
      if (open && vv.offsetTop > 0) window.scrollTo(0, 0);
    };
    const reset = () => {
      tallest = 0;
      setTimeout(update, 300);
    };

    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    window.addEventListener("orientationchange", reset);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
      window.removeEventListener("orientationchange", reset);
      ["--app-height", "--ayo-bottom", "--ayo-max"].forEach((p) => root.style.removeProperty(p));
      delete root.dataset.keyboard;
    };
  }, []);
}
