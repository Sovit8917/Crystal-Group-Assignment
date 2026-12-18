"use client";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/ui/icons";
import { Avatar } from "@/components/ui/primitives";
import { NavLinks } from "./nav-links";

type Props = {
  homeHref: string;
  fullName: string;
  roleLabel: string;
  workspaceLabel: string;
  nav: { href: string; label: string; icon: string }[];
};

/**
 * Mobile hamburger trigger + swipe-enabled modal navigation drawer.
 * Hidden on desktop (> 900px) where the persistent sidebar is shown.
 */
export function MobileNav({ homeHref, fullName, roleLabel, workspaceLabel, nav }: Props) {
  const drawerId = useId();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const drawerRef = useRef<HTMLDialogElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  const openDrawer = useCallback(async () => {
    const drawer = drawerRef.current;
    const scroller = scrollerRef.current;
    if (!drawer || !scroller || drawer.open) return;

    drawer.showModal();

    if (!CSS.supports("scroll-initial-target", "nearest")) {
      scroller.scrollTo({ left: scroller.offsetWidth, behavior: "instant" });
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      );
    }

    scroller.scrollTo({ left: 0, behavior: "auto" });
  }, []);

  const closeDrawer = useCallback(() => {
    const drawer = drawerRef.current;
    const scroller = scrollerRef.current;
    if (!drawer?.open || !scroller) return;

    scroller.scrollTo({ left: scroller.offsetWidth, behavior: "auto" });
  }, []);

  useEffect(() => {
    const drawer = drawerRef.current;
    const scroller = scrollerRef.current;
    const sheet = sheetRef.current;
    if (!drawer || !scroller || !sheet) return;

    const visibleThreshold = 1 / Math.max(1, window.innerWidth);
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries.at(-1);
        if (!entry) return;
        if (entry.intersectionRatio < visibleThreshold) {
          if (drawer.open) drawer.close();
          setOpen(false);
        } else if (entry.intersectionRatio >= 0.99) {
          setOpen(true);
        }
      },
      { root: drawer, threshold: [visibleThreshold, 1] }
    );
    observer.observe(sheet);

    const onScrollFallback = () => {
      if (sheet.offsetWidth <= 0) return;
      const ratio = Math.max(0, Math.min(1, 1 - scroller.scrollLeft / sheet.offsetWidth));
      drawer.style.setProperty("--drawer-backdrop", String(ratio));
    };

    const usesJsBackdrop = !CSS.supports("animation-timeline: scroll()");
    if (usesJsBackdrop) {
      scroller.addEventListener("scroll", onScrollFallback, { passive: true });
    }

    const onCancel = (event: Event) => {
      if (event.cancelable) {
        event.preventDefault();
        closeDrawer();
      }
    };
    drawer.addEventListener("cancel", onCancel);

    return () => {
      observer.disconnect();
      if (usesJsBackdrop) scroller.removeEventListener("scroll", onScrollFallback);
      drawer.removeEventListener("cancel", onCancel);
    };
  }, [closeDrawer]);

  // Close drawer if the route changes (e.g. browser back/forward or link click).
  useEffect(() => {
    if (drawerRef.current?.open) {
      closeDrawer();
    }
  }, [pathname, closeDrawer]);

  return (
    <>
      <button
        type="button"
        className="menu-toggle"
        aria-label="Open navigation menu"
        aria-expanded={open}
        aria-controls={drawerId}
        onClick={openDrawer}
      >
        <Icon name="menu" size={20} />
      </button>

      <dialog
        ref={drawerRef}
        id={drawerId}
        className="Drawer"
        aria-label="Navigation menu"
        onClick={(event) => {
          if (sheetRef.current && !sheetRef.current.contains(event.target as Node)) {
            closeDrawer();
          }
        }}
      >
        <div ref={scrollerRef} className="Drawer-scroller">
          <div ref={sheetRef} className="Drawer-sheet">
            <div className="Drawer-head">
              <Link href={homeHref} className="brand brand-stack" onClick={closeDrawer}>
                <img src="/crystal-logo-black-1.CW5iOGs0.png" alt="Crystal" className="brand-logo" />
                <small>Crystal People · Performance platform</small>
              </Link>
              <button
                type="button"
                className="Drawer-close"
                aria-label="Close navigation menu"
                autoFocus
                onClick={closeDrawer}
              >
                <Icon name="close" size={18} />
              </button>
            </div>

            <div className="Drawer-nav">
              <NavLinks items={nav} onNavigate={closeDrawer} />
            </div>

            <div className="Drawer-foot">
              <div className="Drawer-user">
                <Avatar name={fullName} />
                <span>
                  <b>{fullName}</b>
                  <small>{roleLabel}</small>
                </span>
              </div>
              <span className="workspace-chip">{workspaceLabel}</span>
            </div>
          </div>
        </div>
      </dialog>
    </>
  );
}
