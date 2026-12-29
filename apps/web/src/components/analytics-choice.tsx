"use client";

import { useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

const preference = "pitwall-ga4-v1";
const sections = new Set("circuits compare constructors drivers engines grands-prix milestones nations play points races records seasons teammates tyres".split(" "));

function eligible() {
  return location.hostname === "pitwall.phaseo.app" && navigator.doNotTrack !== "1";
}

function allowed() {
  try {
    return eligible() && localStorage.getItem(preference) === "allow";
  } catch {
    return false;
  }
}

function clearCookies() {
  let cookies: string;
  try {
    cookies = document.cookie;
  } catch {
    return;
  }
  for (const item of cookies.split("; ")) {
    const name = item.split("=")[0];
    if (name.startsWith("pitwall_ga")) {
      document.cookie = name + "=; Path=/; Max-Age=0";
    }
  }
}

export function AnalyticsChoice() {
  const path = useRouterState({ select: state => state.location.pathname });
  const section = path === "/" ? "home" : path.split("/")[1];
  const [enabled, setEnabled] = useState(false);
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    function sync(event?: Event) {
      if (event && "key" in event && event.key !== null && event.key !== preference) return;
      setMessage("");
      const active = allowed();
      setEnabled(active);
      if (!active) clearCookies();
    }
    sync();
    window.addEventListener("storage", sync);
    window.addEventListener("pageshow", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("pageshow", sync);
    };
  }, []);

  function choose(allow: boolean) {
    if (allow && !eligible()) {
      setMessage("Analytics is unavailable on this host or with Do Not Track enabled.");
      return;
    }
    let active = false;
    try {
      localStorage.setItem(preference, allow ? "allow" : "decline");
      active = allow && allowed();
      setMessage("");
    } catch {
      setMessage("Your browser blocked saving this choice. Analytics is off for this page.");
    }
    setEnabled(active);
    if (!active) clearCookies();
  }

  return (
    <div className="text-sm font-normal">
      <Button type="button" variant="ghost" size="sm" aria-expanded={open} onClick={() => setOpen(!open)}>
        Analytics cookies · {enabled ? "On" : "Off"}
      </Button>
      {open && (
        <div className="my-3 max-w-sm space-y-3 text-left leading-relaxed">
          <p>With your permission, Google Analytics counts visits to public sections of this site. Google receives the section name, cookie identifiers, device and browser information and your IP address when you connect. We disable advertising features.</p>
          <p>We save your choice in this browser until you change it or clear site data. Analytics cookies last up to 90 days. Decline at any time to stop future collection and remove these cookies. This does not delete past reports.</p>
          <a className="underline" href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noreferrer">How Google uses data</a>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => choose(false)}>Decline</Button>
            <Button type="button" variant="outline" size="sm" onClick={() => choose(true)}>Allow</Button>
          </div>
          <p role="status">{message || (enabled ? "Analytics is on." : "Analytics is off.")}</p>
        </div>
      )}
      {/* Measure a fixed section label in a separate document without forwarding the page URL. */}
      {enabled && (path === "/" || sections.has(section)) && (
        <iframe key={path} title="Google Analytics" hidden referrerPolicy="no-referrer"
          src={"/site-analytics.html#" + section} />
      )}
    </div>
  );
}
