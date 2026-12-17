"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { RiMenu3Line, RiCloseLine } from "react-icons/ri";
import { useTranslations } from "next-intl";
import LanguageSwitcher from "@/components/LanguageSwitcher";

/* ─────────────────────────────────────────────────────────
   TYPES & DATA
───────────────────────────────────────────────────────── */
const NAV_ITEMS = [
  { key: "home", href: "/" },
  { key: "about", href: "/about" },
  { key: "community", href: "/community" },
  { key: "pricing", href: "/pricing" },
  { key: "marketing", href: "/marketing" },
  { key: "publishing", href: "/publishing" },
  { key: "blog", href: "https://blog.songdis.com" },
  { key: "contact", href: "/contact" },
] as const;

/* ─────────────────────────────────────────────────────────
   GRADIENT BORDER BUTTON
   Reusable — same technique as hero CTA.
   Outer div = gradient bg at 1.34px padding (the "border").
   Inner element = page-bg fill so gradient rim shows.
───────────────────────────────────────────────────────── */
const GradientBorderButton: React.FC<{
  href: string;
  onClick?: () => void;
  children: React.ReactNode;
  className?: string;
}> = ({ href, onClick, children, className = "" }) => (
  <div
    className="inline-block rounded-full p-[1.34px]"
    style={{
      background:
        "linear-gradient(86.92deg, #C30100 11.12%, rgba(255,255,255,0.2) 81.99%)",
    }}
  >
    <Link
      href={href}
      onClick={onClick}
      className={[
        "inline-block font-heading text-white uppercase tracking-widest",
        "rounded-full bg-[#140C0C] transition-all duration-300",
        "hover:bg-white hover:text-[#140C0C] active:bg-white active:text-[#140C0C]",
        "[touch-action:manipulation] [-webkit-tap-highlight-color:transparent]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white",
        className,
      ].join(" ")}
    >
      {children}
    </Link>
  </div>
);

/* ─────────────────────────────────────────────────────────
   NAVBAR
───────────────────────────────────────────────────────── */
const Navbar: React.FC = () => {
  const t = useTranslations("nav");
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const mobileMenuRef = useRef<HTMLDivElement>(null);

  /* ── Scroll blur/border ── */
  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 10);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  /* ── Close on outside click ── */
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  /* ── Lock body scroll ── */
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  return (
    <>
      {/* ════════════════════════════════════
          HEADER
      ════════════════════════════════════ */}
      <header
        role="banner"
        className={[
          "fixed top-0 start-0 end-0 z-50 transition-all duration-300",
          isScrolled
            ? "bg-[#140C0C]/90 backdrop-blur-md border-b border-white/5 shadow-lg shadow-black/40"
            : "bg-transparent",
        ].join(" ")}
      >
        <nav
          aria-label={t("mainNavigation")}
          className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-10 flex items-center justify-between h-[72px]"
        >
          {/* ── LOGO ── */}
          <Link
            href="/"
            aria-label={t("homeLink")}
            className="shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C30100] rounded"
          >
            <Image
              src="/images/logo.svg"
              alt="Songdis"
              width={120}
              height={32}
              className="h-12 w-auto object-contain"
              priority
            />
          </Link>

          {/* ── DESKTOP NAV LINKS — only at xl and above ── */}
          <ul
            className="hidden xl:flex items-center gap-1 2xl:gap-2"
            role="list"
          >
            {NAV_ITEMS.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="
                    relative px-3 py-2 font-body text-sm text-white/75
                    transition-colors duration-200 hover:text-white rounded
                    focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C30100]
                    after:absolute after:bottom-0 after:start-3 after:right-3
                    after:h-px after:bg-[#C30100] after:scale-x-0 after:origin-left
                    after:transition-transform after:duration-200
                    hover:after:scale-x-100
                  "
                >
                  {t(item.key)}
                </Link>
              </li>
            ))}
          </ul>

          {/* ── DESKTOP CTA — only at xl and above ── */}
          <div className="hidden xl:flex items-center gap-4">
            <LanguageSwitcher />
            <Link
              href="/sign-in"
              className="
                font-heading text-xs text-white/80 tracking-widest uppercase
                transition-colors duration-200 hover:text-white
                focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C30100] rounded
              "
            >
              {t("logIn")}
            </Link>

            <GradientBorderButton
              href="/sign-up"
              className="text-xs tracking-widest px-5 py-2.5"
            >
              {t("getStarted")}
            </GradientBorderButton>
          </div>

          {/* ── HAMBURGER — visible on mobile AND tablet (below xl) ── */}
          <div className="xl:hidden flex items-center gap-2">
          <LanguageSwitcher />
          <Link
            href="/sign-in"
            className="
              inline-flex items-center min-h-[40px] px-3 rounded-full border border-white/15
              font-heading text-[11px] text-white tracking-widest uppercase
              transition-colors duration-200 hover:border-white/40 active:bg-white/10
              [touch-action:manipulation] [-webkit-tap-highlight-color:transparent]
              focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C30100]
            "
          >
            {t("logIn")}
          </Link>
          <button
            aria-label={mobileOpen ? t("closeMenu") : t("openMenu")}
            aria-expanded={mobileOpen}
            aria-controls="mobile-menu"
            onClick={() => setMobileOpen((o) => !o)}
            className="
              p-2 text-white rounded transition-colors duration-200
              hover:text-[#C30100] focus-visible:outline-none
              focus-visible:ring-2 focus-visible:ring-[#C30100]
            "
          >
            {mobileOpen ? <RiCloseLine size={26} /> : <RiMenu3Line size={26} />}
          </button>
          </div>
        </nav>
      </header>

      {/* ════════════════════════════════════
          MOBILE MENU OVERLAY
      ════════════════════════════════════ */}
      <div
        id="mobile-menu"
        ref={mobileMenuRef}
        aria-hidden={!mobileOpen}
        className={[
          "fixed inset-0 z-40 xl:hidden transition-opacity duration-300",
          mobileOpen
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none",
        ].join(" ")}
      >
        <div
          aria-hidden="true"
          onClick={() => setMobileOpen(false)}
          className="absolute inset-0 bg-black/70"
        />

        {/* Slide-in drawer */}
        <div
          className={[
            "absolute top-0 end-0 h-full w-72 bg-[#170F0F]",
            "border-s border-white/10 flex flex-col pt-24 pb-10 px-6 gap-1",
            "transform transition-transform duration-300 ease-out",
            mobileOpen ? "translate-x-0" : "translate-x-full rtl:-translate-x-full",
          ].join(" ")}
        >
          {/* Nav links */}
          {NAV_ITEMS.map((item, i) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              style={{ animationDelay: `${i * 40}ms` }}
              className="
                font-body text-sm text-white/75 py-3
                border-b border-white/[0.06] last:border-0
                hover:text-white hover:ps-2 transition-all duration-200
                focus-visible:outline-none focus-visible:ring-2
                focus-visible:ring-[#C30100] rounded
              "
            >
              {t(item.key)}
            </Link>
          ))}

          {/* Mobile CTAs */}
          <div className="mt-8 flex flex-col gap-3">
            <Link
              href="/sign-in"
              onClick={() => setMobileOpen(false)}
              className="
                font-heading text-xs text-center text-white/80 tracking-widest uppercase
                py-3 rounded-full border border-white/20
                hover:border-white hover:text-white active:border-white active:bg-white/10 transition-all duration-200
                [touch-action:manipulation] [-webkit-tap-highlight-color:transparent]
                focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C30100]
              "
            >
              {t("logIn")}
            </Link>

            {/* Gradient border button in mobile drawer */}
            <GradientBorderButton
              href="/sign-up"
              onClick={() => setMobileOpen(false)}
              className="text-xs tracking-widest py-3 w-full text-center"
            >
              {t("getStarted")}
            </GradientBorderButton>
          </div>
        </div>
      </div>
    </>
  );
};

export default Navbar;
