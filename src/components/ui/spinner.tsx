import { Loader2Icon } from "lucide-react"

import { cn } from "@/lib/utils"

const sizeMap = {
  sm: "size-4",
  md: "size-5",
  lg: "size-8",
} as const

interface SpinnerProps extends Omit<React.ComponentProps<"svg">, "size"> {
  size?: keyof typeof sizeMap
}

function Spinner({ className, size = "md", ...props }: SpinnerProps) {
  return (
    <Loader2Icon
      role="status"
      aria-label="Loading"
      className={cn(sizeMap[size], "animate-spin", className)}
      {...props}
    />
  )
}

export { Spinner }
