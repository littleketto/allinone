import React from "react";
import {
  BookOpen,
  Calculator,
  Calendar,
  GitFork,
  LayoutGrid,
} from "lucide-react";
import type { ModuleIconName } from "@/core/registry/modules";

export function ModuleIcon({
  name,
  className,
}: {
  name: ModuleIconName;
  className?: string;
}) {
  switch (name) {
    case "git-fork":
      return <GitFork className={className} />;
    case "calculator":
      return <Calculator className={className} />;
    case "calendar":
      return <Calendar className={className} />;
    case "book-open":
      return <BookOpen className={className} />;
    default:
      return <LayoutGrid className={className} />;
  }
}
