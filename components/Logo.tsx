'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'

interface LogoProps {
  width?: number
  height?: number
  alt?: string
}

export function Logo({ width = 40, height = 40, alt = 'Firmly' }: LogoProps) {
  const [theme, setTheme] = useState<'light' | 'dark'>('light')
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)

    // Check current theme
    const currentTheme = document.documentElement.getAttribute('data-theme') as 'light' | 'dark' | null
    setTheme(currentTheme === 'dark' ? 'dark' : 'light')

    // Watch for theme changes
    const observer = new MutationObserver(() => {
      const theme = document.documentElement.getAttribute('data-theme') as 'light' | 'dark' | null
      setTheme(theme === 'dark' ? 'dark' : 'light')
    })

    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })

    return () => observer.disconnect()
  }, [])

  if (!mounted) return null

  const logoSrc = theme === 'dark' ? '/logos/logo-dark.png' : '/logos/logo-light.png'

  return (
    <Image
      src={logoSrc}
      alt={alt}
      width={width}
      height={height}
      priority
    />
  )
}
