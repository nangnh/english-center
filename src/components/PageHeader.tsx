import Link from "next/link";
import { buttonClass } from "@/components/ui/Button";

interface PageHeaderProps {
  title: string;
  icon?: string;
  backHref?: string;
  backLabel?: string;
  subtitle?: string;
}

// Đầu trang chung cho các trang phụ: nút quay lại dạng viên + tiêu đề lớn.
export function PageHeader({
  title,
  icon,
  backHref = "/",
  backLabel = "Trang chủ",
  subtitle,
}: PageHeaderProps) {
  return (
    <header className="mb-6">
      <Link href={backHref} className={buttonClass("secondary", "md", "text-base")}>
        <span aria-hidden>←</span> {backLabel}
      </Link>
      <h1 className="mt-5 flex items-center gap-3 text-3xl font-black text-garden-deep sm:text-4xl">
        {icon && (
          <span aria-hidden className="text-3xl">
            {icon}
          </span>
        )}
        {title}
      </h1>
      {subtitle && (
        <p className="mt-2 text-lg font-semibold text-garden-soil">{subtitle}</p>
      )}
    </header>
  );
}
