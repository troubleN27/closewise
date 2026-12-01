import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

const badgeVariants = cva(
  "group/badge inline-flex h-6 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border border-transparent px-2.5 py-0.5 text-xs font-medium whitespace-nowrap transition-all focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 aria-invalid:border-destructive aria-invalid:ring-destructive/20 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default: "border-primary/25 bg-primary/10 text-[#5fdcff] [a]:hover:bg-primary/20",
        success: "border-success/25 bg-success/10 text-success [a]:hover:bg-success/20",
        warning: "border-warning/25 bg-warning/10 text-warning [a]:hover:bg-warning/20",
        violet: "border-neon-violet/30 bg-neon-violet/12 text-neon-violet [a]:hover:bg-neon-violet/20",
        lime: "border-neon-lime/30 bg-neon-lime/10 text-neon-lime [a]:hover:bg-neon-lime/20",
        pink: "border-neon-pink/30 bg-neon-pink/12 text-neon-pink [a]:hover:bg-neon-pink/20",
        secondary:
          "border-white/[0.06] bg-white/[0.06] text-foreground/85 [a]:hover:bg-white/10",
        destructive:
          "border-destructive/25 bg-destructive/10 text-destructive focus-visible:ring-destructive/30 [a]:hover:bg-destructive/20",
        outline:
          "border-white/10 text-muted-foreground [a]:hover:bg-white/5 [a]:hover:text-foreground",
        ghost:
          "text-muted-foreground hover:bg-white/5 hover:text-foreground",
        link: "text-primary underline-offset-4 hover:underline",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "span"

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Badge, badgeVariants }
