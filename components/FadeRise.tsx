"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";

// Optional Framer Motion wrapper. Transform and opacity only; static under reduced motion.
// Remove framer-motion from package.json if an app does not use it.
type Props = { children: ReactNode; index?: number; as?: "div" | "h1" | "h2" };

export default function FadeRise({ children, index = 0, as = "div" }: Props) {
  const reduce = useReducedMotion();
  const Tag = motion[as];
  if (reduce) return <Tag>{children}</Tag>;
  return (
    <Tag
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, delay: index * 0.08, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </Tag>
  );
}
