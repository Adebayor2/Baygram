import { APP_NAME } from "@/lib/constants";
import { cn } from "@/lib/utils";

export function Logo({
  light = false,
  className,
}: {
  light?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 font-heading text-xl font-extrabold tracking-tight",
        light ? "text-white" : "text-navy",
        className,
      )}
    >
      {APP_NAME}
      <span aria-hidden="true" className="size-2.5 rounded-full bg-ice-300" />
    </span>
  );
}
