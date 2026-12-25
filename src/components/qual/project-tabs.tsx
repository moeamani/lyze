"use client";
import { useTranslations } from "next-intl";
import Link from "next/link";

export function ProjectTabs({ base }: { base: string }) {
  const t = useTranslations("projectTabs");
  return (
    <nav aria-label={t("label")} className="border-b">
      <Link
        href={base}
        className="inline-flex h-11 items-center border-b-2 border-primary px-3 text-sm font-medium"
      >
        {t("studies")}
      </Link>
    </nav>
  );
}
