import Link from "next/link";
import type { ReactNode } from "react";
import { buttonClass } from "@/components/ui/Button";

interface PageHeaderProps {
  title: string;
  icon?: string;
  backHref?: string;
  backLabel?: string;
  subtitle?: string;
  /** Nút phụ bên phải nút quay lại (vd nút loa, TD-12). */
  actions?: ReactNode;
  /** Ngôn ngữ của tiêu đề khi khác trang (vd "en" cho tên bài tiếng Anh, TD-24). */
  titleLang?: string;
}

// Đầu trang chung cho các trang phụ: nút quay lại dạng viên + tiêu đề lớn.
export function PageHeader({
  title,
  icon,
  backHref = "/",
  backLabel = "Trang chủ",
  subtitle,
  actions,
  titleLang,
}: PageHeaderProps) {
  return (
    <header className="mb-6">
      <div className="flex items-center justify-between gap-3">
        <Link href={backHref} className={buttonClass("secondary", "md", "text-base")}>
          <span aria-hidden>←</span> {backLabel}
        </Link>
        {actions}
      </div>
      <h1 className="mt-5 flex items-center gap-3 text-3xl font-black text-garden-deep sm:text-4xl">
        {icon && (
          <span aria-hidden className="text-3xl">
            {icon}
          </span>
        )}
        <span lang={titleLang}>{title}</span>
      </h1>
      {subtitle && (
        <p className="mt-2 text-lg font-semibold text-garden-soil">{subtitle}</p>
      )}
    </header>
  );
}
