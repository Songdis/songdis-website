"use client";

import Link from "next/link";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { removeToken } from "@/lib/api/auth";
import { clearUserCache } from "@/lib/hooks/useUser";
import { useBilling } from "@/lib/hooks/useBilling";
import { ANALYTICS_V2_ENABLED } from "@/lib/featureFlags";
import { isSupportReady, onSupportReady, openSupport } from "@/lib/support/controller";

function SupportIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" className="w-full h-full">
      <circle cx="12" cy="12" r="9" />
      <path d="M9.2 9.2a2.9 2.9 0 0 1 5.6 1c0 1.9-2.8 2.4-2.8 4" />
      <path d="M12 17.5h.01" />
    </svg>
  );
}

const ROSTER_NAV = { label: "roster", href: "/dashboard/label", svgIcon: <RosterIcon /> };

/*
 * NOTE: this array is not rendered in order.
 *
 * MAIN_NAV[0] is rendered on its own, then Roster and the Release dropdown are injected,
 * then MAIN_NAV.slice(1) follows. So index 1 is what appears DIRECTLY BELOW Release —
 * which is where Publishing belongs: you release the recording, then you collect on the
 * song. Anything reordered here has to be read against the render block below.
 */
const MAIN_NAV = [
  { label: "dashboard", href: "/dashboard", icon: "/images/home.svg" },
  // Sits under Release. Main nav rather than Artist Tools because publishing is a second
  // income stream, not a utility beside Splitr and Release Links.
  { label: "publishing", href: "/dashboard/publishing", badge: "new", svgIcon: <PublishingIcon /> },
  { label: "earnings", href: "/dashboard/earnings", icon: "/images/money.svg" },
  // Directly under Earnings, and in Main rather than Artist Tools: a split is how the money
  // is divided, so it belongs beside the money and not beside the utilities.
  { label: "splitr", href: "/dashboard/splitr", icon: "/images/splitr.svg" },
  /*
   * Analytics points at v2 once the flag is on, and falls back to v1 otherwise.
   *
   * It is not a hard switch on purpose: dashboard/analytics-v2/layout.tsx calls notFound()
   * when NEXT_PUBLIC_ANALYTICS_V2 is unset, so hardcoding the v2 href would give every
   * artist a 404 on any build where that variable is missing. Reading the same flag the
   * route guards itself with means the link can never point somewhere that 404s.
   *
   * matchPrefix because v2 has sub-routes (tracks, trends, breakdowns) and the item would
   * otherwise un-highlight as soon as the artist opened one of its tabs.
   */
  {
    label: "analytics",
    href: ANALYTICS_V2_ENABLED ? "/dashboard/analytics-v2" : "/dashboard/analytics",
    badge: ANALYTICS_V2_ENABLED ? "beta" : undefined,
    matchPrefix: ANALYTICS_V2_ENABLED,
    icon: "/images/analytics-dashboard.svg",
  },
  { label: "royaltyReport", href: "/dashboard/royalties", icon: "/images/document.svg" },
];

function HeadphoneIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 18v-6a9 9 0 0118 0v6" />
      <path d="M21 19a2 2 0 01-2 2h-1a2 2 0 01-2-2v-3a2 2 0 012-2h3zM3 19a2 2 0 002 2h1a2 2 0 002-2v-3a2 2 0 00-2-2H3z" />
    </svg>
  );
}

/**
 * One navigable row.
 *
 * `matchPrefix` opts into prefix matching for routes that have sub-routes of their own —
 * without it such an item un-highlights the moment the artist opens one of its tabs.
 */
type NavLeaf = {
  label: string;
  href: string;
  icon?: string;
  svgIcon?: React.ReactNode;
  badge?: string;
  highlight?: boolean;
  matchPrefix?: boolean;
};

/** A collapsible parent with no route of its own — Release, Links. */
type NavGroup = {
  label: string;
  icon?: string;
  svgIcon?: React.ReactNode;
  children: NavLeaf[];
};

type NavEntry = NavLeaf | NavGroup;

const isGroup = (entry: NavEntry): entry is NavGroup => "children" in entry;

const RELEASE_CHILDREN: NavLeaf[] = [
  { label: "yourMusic", href: "/dashboard/music", icon: "/images/dashboard-music.svg" },
  { label: "videos", href: "/dashboard/videos", svgIcon: <VideoIcon /> },
  { label: "migrations", href: "/dashboard/migrations", badge: "new", svgIcon: <MigrationsIcon /> },
];

const AI_TOOLS = [
  { label: "ayo", href: "/dashboard/ayo", icon: "/images/ayo.svg", highlight: true },
];

/**
 * The two kinds of shareable link, grouped.
 *
 * They were adjacent top-level items and were constantly confused for each other, which is
 * what grouping fixes: the distinction is the only thing the two rows are ever read for.
 * Release Links points at the DSPs once a release is out; Private Links lets someone hear it
 * before it is.
 */
const LINK_CHILDREN: NavLeaf[] = [
  { label: "releaseLinks", href: "/dashboard/release-links", icon: "/images/link.svg" },
  { label: "privateLinks", href: "/dashboard/private-links", badge: "new", svgIcon: <HeadphoneIcon /> },
];

/*
 * Amplify is hidden from the nav.
 *
 * Only the menu entry is gone — /dashboard/amplify still exists and still answers, so any
 * link already shared or bookmarked keeps working and nothing was deleted. Putting the line
 * back is all that is needed to restore it:
 *
 *   { label: "Amplify", href: "/dashboard/amplify", icon: "/images/megaphone.svg" },
 */
const ARTIST_TOOLS: NavEntry[] = [
  { label: "shoutOut", href: "/dashboard/shout-out", badge: "new", svgIcon: <ShoutOutIcon /> },
  { label: "pressKit", href: "/dashboard/press-kit", badge: "new", svgIcon: <PressKitIcon /> },
  // Sits where the two link rows used to, so the habit of reaching here still works.
  { label: "links", icon: "/images/link.svg", children: LINK_CHILDREN },
  { label: "playlistPortal", href: "/dashboard/playlist-portal", icon: "/images/playlist-broken.svg" },
];

const SETTINGS_NAV = [
  { label: "settings", href: "/dashboard/settings", icon: "/images/settings.svg" },
];


function NavItem({
  item,
  pathname,
  collapsed,
  isLocked,
}: {
  item: NavLeaf;
  pathname: string;
  collapsed: boolean;
  isLocked?: boolean;
}) {
  const t = useTranslations("dashboard.sidebar");
  /*
   * Exact match by default. Opt-in prefix matching for items whose route has children, so
   * the item stays lit while the artist is inside one of its tabs. Left off by default
   * because "/dashboard" is a prefix of every other route and would light up permanently.
   */
  const active =
    pathname === item.href ||
    (item.matchPrefix === true && pathname.startsWith(`${item.href}/`));
  const blocked = isLocked && item.href !== "/dashboard" && item.href !== "/dashboard/settings";

  return (
    <li className="relative group/item">
      {blocked ? (
        <span
          className={[
            "flex items-center gap-2 px-2.5 py-2 rounded-lg transition-all duration-200 cursor-not-allowed opacity-30",
            collapsed ? "justify-center" : "",
          ].join(" ")}
        >
          <span className="shrink-0 w-4 h-4 relative flex items-center justify-center opacity-40">
            {item.svgIcon ?? (
              item.icon ? <Image src={item.icon} alt={t(item.label)} fill className="object-contain" unoptimized /> : null
            )}
          </span>
          {!collapsed && (
            <span className="font-body text-[13px] flex items-center gap-1.5 truncate">
              {t(item.label)}
            </span>
          )}
        </span>
      ) : (
        <Link
          href={item.href}
          className={[
            "flex items-center gap-2 px-2.5 py-2 rounded-lg transition-all duration-200",
            collapsed ? "justify-center" : "",
            active
              ? item.highlight
                ? "bg-[#C30100]/20 text-[#C30100]"
                : "bg-white/[0.08] text-white"
              : "text-white/60 hover:text-white hover:bg-white/[0.05]",
          ].join(" ")}
        >
          <span className={[
            "shrink-0 w-4 h-4 relative transition-opacity flex items-center justify-center",
            active ? "opacity-100" : "opacity-40 group-hover/item:opacity-70",
          ].join(" ")}>
            {item.svgIcon ?? (
              item.icon ? <Image src={item.icon} alt={t(item.label)} fill className="object-contain" unoptimized /> : null
            )}
          </span>
          {!collapsed && (
            <span className="font-body text-[13px] flex items-center gap-1.5 truncate">
              {t(item.label)}
              {item.badge && (
                <span className="text-[8px] font-heading tracking-widest px-1 py-px rounded-sm bg-[#C30100]/20 text-[#C30100] leading-none">
                  {t(item.badge)}
                </span>
              )}
            </span>
          )}
        </Link>
      )}
      {collapsed && (
        <div className="pointer-events-none absolute start-full top-1/2 -translate-y-1/2 ms-3 z-50 opacity-0 group-hover/item:opacity-100 transition-opacity duration-150">
          <div className="relative">
            <div className="absolute start-0 top-1/2 -translate-y-1/2 -translate-x-1.5 rtl:translate-x-1.5 rtl:rotate-180 w-0 h-0"
              style={{ borderTop: "5px solid transparent", borderBottom: "5px solid transparent", borderRight: "6px solid #1A0808" }} />
            <span className="block whitespace-nowrap bg-[#1A0808] border border-white/[0.08] text-white font-body text-xs rounded-lg px-3 py-2 shadow-xl">
              {t(item.label)}
            </span>
          </div>
        </div>
      )}
    </li>
  );
}


function NavSection({
  label,
  items,
  pathname,
  collapsed,
  isLocked,
}: {
  label: string;
  items: NavEntry[];
  pathname: string;
  collapsed: boolean;
  isLocked?: boolean;
}) {
  const t = useTranslations("dashboard.sidebar");
  return (
    <div>
      {collapsed ? (
        <div className="h-px bg-white/[0.06] mx-2 mb-1.5" />
      ) : (
        <p className="font-heading text-white/30 uppercase text-[10px] tracking-[0.25em] px-2.5 mb-1.5">
          {t(label)}
        </p>
      )}
      <ul className="flex flex-col gap-px">
        {/* A section can hold collapsible groups as well as plain rows. */}
        {items.map((item) =>
          isGroup(item) ? (
            <NavDropdown
              key={t(item.label)}
              label={item.label}
              icon={item.icon}
              svgIcon={item.svgIcon}
              items={item.children}
              pathname={pathname}
              collapsed={collapsed}
              isLocked={isLocked}
            />
          ) : (
            <NavItem key={item.href} item={item} pathname={pathname} collapsed={collapsed} isLocked={isLocked} />
          ),
        )}
      </ul>
    </div>
  );
}


/**
 * A collapsible parent row.
 *
 * Was ReleaseDropdown, hardcoded to Release's label, icon and children. Generalised when
 * Links needed the same behaviour — the alternative was a second copy of this whole
 * component, including its collapsed-sidebar tooltip, which is where the two would have
 * silently drifted apart.
 */
function NavDropdown({
  label,
  icon,
  svgIcon,
  items,
  pathname,
  collapsed,
  isLocked,
}: {
  label: string;
  icon?: string;
  svgIcon?: React.ReactNode;
  items: NavLeaf[];
  pathname: string;
  collapsed: boolean;
  isLocked?: boolean;
}) {
  const t = useTranslations("dashboard.sidebar");
  const isActive = items.some((c) => pathname === c.href || pathname.startsWith(c.href + "/"));
  const [open, setOpen] = useState(isActive);

  // The parent's own glyph, which is an <Image> for the icon files and inline SVG otherwise.
  const parentIcon = svgIcon ?? (icon ? (
    <Image src={icon} alt="" width={16} height={16} className="object-contain" unoptimized />
  ) : null);

  useEffect(() => {
    if (isActive) setOpen(true);
  }, [isActive]);

  if (isLocked) {
    return (
      <li className="relative group/item">
        <span className="flex items-center gap-2 px-2.5 py-2 rounded-lg transition-all duration-200 cursor-not-allowed opacity-30">
          <span className="shrink-0 w-4 h-4 relative flex items-center justify-center opacity-40">
            {parentIcon}
          </span>
          {!collapsed && (
            <span className="font-body text-[13px] flex-1">{t(label)}</span>
          )}
        </span>
      </li>
    );
  }

  return (
    <li className="relative group/item">
      {/* Parent toggle */}
      <button
        onClick={() => setOpen((o) => !o)}
        className={[
          "flex items-center gap-2 px-2.5 py-2 rounded-lg transition-all duration-200 w-full text-start",
          collapsed ? "justify-center" : "",
          isActive
            ? "bg-white/[0.08] text-white"
            : "text-white/60 hover:text-white hover:bg-white/[0.05]",
        ].join(" ")}
      >
        <span className="shrink-0 w-4 h-4 relative transition-opacity flex items-center justify-center opacity-40 group-hover/item:opacity-70">
          {parentIcon}
        </span>
        {!collapsed && (
          <>
            <span className="font-body text-[13px] flex-1">{t(label)}</span>
            <span className="text-white/25 transition-transform">
              {open ? <ChevronUpIcon /> : <ChevronDownIcon />}
            </span>
          </>
        )}
      </button>

      {/* Collapsed tooltip */}
      {collapsed && (
        <div className="pointer-events-none absolute start-full top-0 ms-3 z-50 opacity-0 group-hover/item:opacity-100 transition-opacity duration-150">
          <div className="relative pt-2">
            <div className="absolute start-0 top-1/2 -translate-y-1/2 -translate-x-1.5 rtl:translate-x-1.5 rtl:rotate-180 w-0 h-0"
              style={{ borderTop: "5px solid transparent", borderBottom: "5px solid transparent", borderRight: "6px solid #1A0808" }} />
            <div className="bg-[#1A0808] border border-white/[0.08] rounded-lg px-3 py-2 shadow-xl whitespace-nowrap">
              <p className="font-heading text-white text-[10px] uppercase tracking-widest mb-1.5">{t(label)}</p>
              {items.map((child) => (
                <Link key={child.href} href={child.href}
                  className={[
                    "flex items-center gap-2 py-1 rounded transition-colors",
                    pathname === child.href ? "text-white" : "text-white/50 hover:text-white",
                  ].join(" ")}>
                  <span className="w-3 h-3 shrink-0 flex items-center justify-center">
                    {"svgIcon" in child && child.svgIcon ? child.svgIcon : (
                      "icon" in child && child.icon ? <Image src={child.icon} alt="" width={12} height={12} className="object-contain" unoptimized /> : null
                    )}
                  </span>
                  <span className="font-body text-[11px]">{t(child.label)}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Children (expanded only) */}
      {open && !collapsed && (
        <ul className="flex flex-col gap-px ms-4 mt-px">
          {items.map((child) => (
            <li key={child.href} className="relative group/child">
              <Link
                href={child.href}
                className={[
                  "flex items-center gap-2 px-2.5 py-1.5 rounded-lg transition-all duration-200",
                  pathname === child.href
                    ? "bg-white/[0.08] text-white"
                    : "text-white/50 hover:text-white hover:bg-white/[0.05]",
                ].join(" ")}
              >
                <span className={[
                  "shrink-0 w-3.5 h-3.5 relative transition-opacity flex items-center justify-center",
                  pathname === child.href ? "opacity-100" : "opacity-40 group-hover/child:opacity-70",
                ].join(" ")}>
                  {"svgIcon" in child && child.svgIcon ? child.svgIcon : (
                    "icon" in child && child.icon ? <Image src={child.icon} alt={t(child.label)} fill className="object-contain" unoptimized /> : null
                  )}
                </span>
                <span className="font-body text-[12px] flex items-center gap-1.5 truncate">
                  {t(child.label)}
                  {child.badge && (
                    <span className="text-[7px] font-heading tracking-widest px-1 py-px rounded-sm bg-[#C30100]/20 text-[#C30100] leading-none">
                      {t(child.badge)}
                    </span>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}


function ChevronDownIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="6 9 12 15 18 9"/>
    </svg>
  );
}
function ChevronUpIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="18 15 12 9 6 15"/>
    </svg>
  );
}
function MigrationsIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="17 1 21 5 17 9"/>
      <path d="M3 11V9a4 4 0 0 1 4-4h14"/>
      <polyline points="7 23 3 19 7 15"/>
      <path d="M21 13v2a4 4 0 0 1-4 4H3"/>
    </svg>
  );
}
function ReleaseIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 18V5l12-2v13"/>
      <circle cx="6" cy="18" r="3"/>
      <circle cx="18" cy="16" r="3"/>
    </svg>
  );
}
/**
 * Publishing.
 *
 * A quill over a stave — the SONG as written, which is exactly what this feature collects
 * on, as distinct from the recording. Previously this reused splitr.svg, so two unrelated
 * features were indistinguishable in the sidebar.
 */
function PublishingIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {/* stave */}
      <path d="M3 6h8M3 10h6M3 14h5" />
      {/* quill */}
      <path d="M21 3c-4.5 1-8 4.5-9 9l-1.5 4 4-1.5c4.5-1 8-4.5 9-9z" />
      <path d="M14.5 9.5 9 15" />
    </svg>
  );
}

function ShoutOutIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="5" width="18" height="14" rx="2"/>
      <path d="m3 7 9 6 9-6"/>
    </svg>
  );
}

function PressKitIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 22V4a2 2 0 0 1 2-2h9l5 5v15a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/>
      <path d="M15 2v5h5"/>
      <path d="M9 12h6M9 16h4"/>
    </svg>
  );
}
function RosterIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
      <circle cx="9" cy="7" r="4"/>
      <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
      <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
    </svg>
  );
}
function VideoIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="4" width="15" height="16" rx="2"/>
      <polygon points="22 7 17 12 22 17"/>
    </svg>
  );
}


interface SidebarProps {
  onClose?: () => void;
  isMobile?: boolean;
  isLocked?: boolean;
  user?: { first_name: string; last_name: string; email: string; avatar_url?: string } | null;
}

export default function Sidebar({ onClose, isMobile, user, isLocked = false }: SidebarProps) {
  const t = useTranslations("dashboard.sidebar");
  const displayName = user ? `${user.first_name} ${user.last_name}`.trim() : t("artist");
  const avatar = user?.avatar_url || "/images/avatar-artiste.svg";
  const { planName, isExpired, hasSubscription, endDate, isLabel } = useBilling(0);
  const showRoster = ANALYTICS_V2_ENABLED && isLabel;
  const plan = planName ?? t("freePlan");
  const expiryLabel = isLocked
    ? (isExpired || hasSubscription ? t("expired") : t("noPlan"))
    : endDate && Math.ceil((new Date(endDate).getTime() - Date.now()) / 86400000) <= 3
      ? t("expiresInDays", { days: Math.max(0, Math.ceil((new Date(endDate).getTime() - Date.now()) / 86400000)) })
      : null;
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);

  /*
   * Whether the help desk actually loaded.
   *
   * The widget's own floating bubble is hidden so support can live here instead, which means
   * this button is the only way in — and a button that silently does nothing is worse than
   * no button. It appears only once the widget has signalled it is ready, so an environment
   * without Zoho configured simply has no Support item.
   */
  const [supportReady, setSupportReady] = useState(isSupportReady());

  useEffect(() => onSupportReady(setSupportReady), []);

  const handleLogout = () => {
    removeToken();
    clearUserCache();
    router.push("/sign-in");
  };

  return (
    <aside
      className={[
        "flex flex-col h-full bg-[#140C0C] border-e border-white/[0.06] shrink-0 transition-all duration-300",
        collapsed ? "w-[64px]" : "w-[220px] lg:w-[185px]",
      ].join(" ")}
    >
      {/* Logo + collapse */}
      <div className={[
        "flex items-center pt-5 pb-5 px-3 gap-2",
        collapsed ? "justify-center" : "justify-between",
      ].join(" ")}>
        {!collapsed && (
          <Link href="/dashboard" className="flex items-center gap-2 min-w-0">
            <Image src="/images/logo.svg" alt="Songdis" priority width={120} height={32} className="h-8 w-auto object-contain" />
          </Link>
        )}
        {collapsed && (
          <Link href="/dashboard" className="relative shrink-0">
            <Image src="/images/logo-half.svg" alt="Songdis" priority width={120} height={32} className="h-8 w-auto object-contain" />
          </Link>
        )}
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? t("expand") : t("collapse")}
            className="text-white/30 hover:text-white transition-colors focus-visible:outline-none p-1 rounded"
          >
            {collapsed ? <ExpandIcon /> : <CollapseIcon />}
          </button>
          {isMobile && !collapsed && (
            <button onClick={onClose} className="text-white/40 hover:text-white transition-colors p-1">
              <CloseIcon />
            </button>
          )}
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto overflow-x-hidden px-2 flex flex-col gap-4">
        <div>
          <p className="font-heading text-white/30 uppercase text-[10px] tracking-[0.25em] px-2.5 mb-1.5">{t("main")}</p>
          <ul className="flex flex-col gap-px">
            <NavItem item={MAIN_NAV[0]} pathname={pathname} collapsed={collapsed} isLocked={isLocked} />
            {showRoster && (
              <NavItem item={ROSTER_NAV} pathname={pathname} collapsed={collapsed} isLocked={isLocked} />
            )}
            <NavDropdown
              label="release"
              svgIcon={<ReleaseIcon />}
              items={RELEASE_CHILDREN}
              pathname={pathname}
              collapsed={collapsed}
              isLocked={isLocked}
            />
            {MAIN_NAV.slice(1).map((item) => (
              <NavItem key={item.href} item={item} pathname={pathname} collapsed={collapsed} isLocked={isLocked} />
            ))}
          </ul>
        </div>
        <NavSection label="aiTools"      items={AI_TOOLS}     pathname={pathname} collapsed={collapsed} isLocked={isLocked} />
        <NavSection label="artistTools" items={ARTIST_TOOLS} pathname={pathname} collapsed={collapsed} isLocked={isLocked} />
        <NavSection label="settings"     items={SETTINGS_NAV} pathname={pathname} collapsed={collapsed} isLocked={isLocked} />
      </nav>

      {/* Bottom */}
      <div className={["px-2 pb-4 flex flex-col gap-2.5", collapsed ? "items-center" : ""].join(" ")}>
        {supportReady && (
          <div className="relative group/support w-full">
            <button
              onClick={openSupport}
              className={[
                "flex items-center gap-2 px-2.5 py-2 rounded-lg text-white/60 hover:text-white hover:bg-white/[0.05] transition-colors w-full",
                collapsed ? "justify-center" : "",
              ].join(" ")}
            >
              <span className="shrink-0 w-4 h-4 relative opacity-40 group-hover/support:opacity-70 transition-opacity">
                <SupportIcon />
              </span>
              {!collapsed && <span className="font-body text-[13px]">{t("support")}</span>}
            </button>
            {collapsed && (
              <div className="pointer-events-none absolute start-full top-1/2 -translate-y-1/2 ms-3 z-50 opacity-0 group-hover/support:opacity-100 transition-opacity duration-150">
                <span className="block whitespace-nowrap bg-[#1A0808] border border-white/[0.08] text-white font-body text-xs rounded-lg px-3 py-2 shadow-xl">
                  {t("support")}
                </span>
              </div>
            )}
          </div>
        )}

        <div className="relative group/logout w-full">
          <button
            onClick={handleLogout}
            className={[
              "flex items-center gap-2 px-2.5 py-2 rounded-lg text-[#C30100] hover:bg-[#C30100]/10 transition-colors w-full",
              collapsed ? "justify-center" : "",
            ].join(" ")}
          >
            <span className="shrink-0 w-4 h-4 relative">
              <Image src="/images/logout.svg" alt={t("logOut")} fill className="object-contain" unoptimized />
            </span>
            {!collapsed && <span className="font-body text-[13px]">{t("logOut")}</span>}
          </button>
          {collapsed && (
            <div className="pointer-events-none absolute start-full top-1/2 -translate-y-1/2 ms-3 z-50 opacity-0 group-hover/logout:opacity-100 transition-opacity duration-150">
              <span className="block whitespace-nowrap bg-[#1A0808] border border-white/[0.08] text-white font-body text-xs rounded-lg px-3 py-2 shadow-xl">
                {t("logOut")}
              </span>
            </div>
          )}
        </div>

        {collapsed ? (
          <div className="relative group/user">
            <div className="relative w-8 h-8 rounded-full overflow-hidden border border-white/10 cursor-pointer">
              <Image src={avatar} alt={displayName} fill className="object-cover" unoptimized />
            </div>
            <div className="pointer-events-none absolute start-full top-1/2 -translate-y-1/2 ms-3 z-50 opacity-0 group-hover/user:opacity-100 transition-opacity duration-150">
              <div className="bg-[#1A0808] border border-white/[0.08] rounded-lg px-3 py-2 shadow-xl">
                <p className="font-heading text-white text-xs uppercase tracking-wide whitespace-nowrap">{displayName}</p>
                <p className="font-body text-white/40 text-[10px] whitespace-nowrap">{plan}{expiryLabel ? ` \u00b7 ${expiryLabel}` : ""}</p>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 px-2 py-2 rounded-xl bg-white/[0.04] border border-white/[0.06]">
            <div className="relative w-7 h-7 rounded-full overflow-hidden shrink-0 border border-white/10">
              <Image src={avatar} alt={displayName} fill className="object-cover" unoptimized />
            </div>
            <div className="min-w-0">
              <p className="font-heading text-white text-[11px] uppercase tracking-wide truncate">{displayName}</p>
              <p className={`font-body text-[9px] truncate ${isLocked ? "text-[#C30100]" : "text-white/40"}`}>
                {plan}{expiryLabel ? ` \u00b7 ${expiryLabel}` : ""}
              </p>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}


function CollapseIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="15 18 9 12 15 6"/>
    </svg>
  );
}
function ExpandIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="9 18 15 12 9 6"/>
    </svg>
  );
}
function CloseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18"/>
      <line x1="6" y1="6" x2="18" y2="18"/>
    </svg>
  );
}
