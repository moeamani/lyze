"use client";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export function ProjectTabs({ base }: { base: string }) {
  const t = useTranslations("projectTabs");
  const pathname = usePathname();
  const tabs = [
    { href: base, label: t("studies"), active: pathname === base },
    {
      href: `${base}/reports`,
      label: t("reports"),
      active: pathname.startsWith(`${base}/reports`),
    },
  ];
  return (
    <nav aria-label={t("label")} className="border-b">
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={tab.active ? "page" : undefined}
          className={cn(
            "inline-flex h-11 items-center border-b-2 px-3 text-sm font-medium",
            tab.active
              ? "border-primary"
              : "border-transparent text-muted-foreground",
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
