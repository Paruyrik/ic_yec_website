'use client'

import React, { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowIcon } from '@/components/ui/ArrowIcon'

interface TimelineStep {
  icon?: string | null
  title: string
  description?: string | null
  duration?: string | null
}

interface Props {
  title: string
  steps: TimelineStep[]
}

/**
 * The application process is a real sequence, so it is told as one: the heading
 * and a big step counter stay pinned while the steps scroll past, and the step
 * in the middle of the screen is the one that lights up.
 */
export function ApplicationTimeline({ title, steps }: Props) {
  const listRef = useRef<HTMLOListElement>(null)
  const [active, setActive] = useState(0)

  useEffect(() => {
    const items = listRef.current?.querySelectorAll<HTMLLIElement>('[data-step]')
    if (!items?.length) return
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.step))
        }
      },
      { rootMargin: '-45% 0px -45% 0px' },
    )
    items.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [steps.length])

  if (steps.length === 0) return null
  const progress = steps.length > 1 ? active / (steps.length - 1) : 1

  return (
    <section className="howto" style={{ '--progress': progress } as React.CSSProperties}>
      <div className="container howto__grid">
        <div className="howto__pin">
          <h2 className="section-header__title">{title}</h2>
          <p className="howto__lede">From your application to the day you travel, this is what happens.</p>
          <div className="howto__counter" aria-hidden="true">
            <span className="howto__now" key={active}>{active + 1}</span>
            <span className="howto__of">of {steps.length}</span>
          </div>
          <p className="howto__current" key={`t-${active}`}>{steps[active]?.title}</p>
          <Link href="/open-calls" className="btn btn-indigo howto__cta">See open calls <ArrowIcon /></Link>
        </div>

        <ol className="howto__list" ref={listRef}>
          {steps.map((step, i) => (
            <li
              key={i}
              data-step={i}
              className={`howto__step${i === active ? ' is-active' : ''}${i < active ? ' is-done' : ''}`}
            >
              <span className="howto__num" aria-hidden="true">{i + 1}</span>
              <div className="howto__body">
                {step.duration && <span className="howto__dur">{step.duration}</span>}
                <h3 className="howto__title">
                  {step.icon && <span aria-hidden="true" className="howto__icon">{step.icon}</span>}
                  {step.title}
                </h3>
                {step.description && <p className="howto__desc">{step.description}</p>}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
