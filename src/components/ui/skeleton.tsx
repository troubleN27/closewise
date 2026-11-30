import { cn } from "cn"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("animate-[cw-shimmer_1.6s_linear_infinite] rounded-lg bg-surface-2 [background-image:linear-gradient(100deg,transparent_30%,rgb(255_255_255/5%)_50%,transparent_70%)] [background-size:200%_100%]", className)}
      {...props}
    />
  )
}

export { Skeleton }
