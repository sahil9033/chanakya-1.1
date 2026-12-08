import type { CSSProperties, ReactNode } from 'react'

type RevealProps = {
  children: ReactNode
  className?: string
  delay?: number
  style?: CSSProperties
}

export default function Reveal({ children, className = '', style }: RevealProps) {
  return (
    <div className={className} style={style}>
      {children}
    </div>
  )
}
