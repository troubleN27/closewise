"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

// Registered once on the client; GSAP never runs during server render (only inside useGSAP).
if (typeof window !== "undefined") {
  gsap.registerPlugin(useGSAP, ScrollTrigger);
}

/** Media query under which motion plays; with reduced motion the final state is shown at once. */
export const MOTION_OK = "(prefers-reduced-motion: no-preference)";

/** House easing: quick start, long soft landing. */
export const EASE_OUT = "power3.out";

export { gsap, ScrollTrigger, useGSAP };
