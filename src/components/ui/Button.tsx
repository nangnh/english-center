import { forwardRef, type ButtonHTMLAttributes } from "react";

type Variant = "primary" | "sun" | "secondary" | "ghost";
type Size = "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

// Nút dạng viên thuốc, vùng chạm ≥ 48px (design system: Squishy Action Buttons).
const base =
  "eg-press inline-flex items-center justify-center gap-2 rounded-full font-extrabold " +
  "min-h-[48px] min-w-[48px] transition-colors " +
  "disabled:cursor-not-allowed disabled:opacity-50 disabled:active:translate-y-0";

const sizes: Record<Size, string> = {
  md: "px-5 py-2.5 text-lg",
  lg: "min-h-[60px] px-8 py-3 text-xl",
};

export const BUTTON_VARIANTS: Record<Variant, string> = {
  primary: "bg-garden-deep text-white shadow-press hover:bg-[#075a39]",
  sun: "bg-garden-sun text-garden-ink shadow-press-sun hover:bg-[#e2bc3a]",
  secondary:
    "border-2 border-garden-line bg-white text-garden-deep shadow-press-soft hover:bg-garden-mint",
  ghost: "bg-transparent text-garden-deep hover:bg-white/70",
};

export function buttonClass(
  variant: Variant = "primary",
  size: Size = "md",
  extra = ""
): string {
  return `${base} ${sizes[size]} ${BUTTON_VARIANTS[variant]} ${extra}`;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    { variant = "primary", size = "md", className = "", ...props },
    ref
  ) {
    return (
      <button
        ref={ref}
        className={buttonClass(variant, size, className)}
        {...props}
      />
    );
  }
);
