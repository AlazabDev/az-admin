"use client";

import { Button } from "@/components/ui/button";
import { useTheme } from "@/context/theme-context";
import { MoonIcon, SunIcon } from "@/icons";
import { useTranslations } from "next-intl";

export default function ThemeToggleButton() {
  const { toggleTheme, theme } = useTheme();
  const t = useTranslations("admin");

  return (
    <Button
      variant="outline"
      size="icon-lg"
      className="relative"
      aria-label={t("theme")}
      onClick={toggleTheme}
    >
      {theme === "dark" ? <SunIcon /> : <MoonIcon />}
    </Button>
  );
}
