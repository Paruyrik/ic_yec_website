'use client'

import React, { useId, useState } from 'react'
import { ArrowIcon } from '@/components/ui/ArrowIcon'

interface Item {
  question: string
  answer: string
}

interface Props {
  title: string
  subtitle?: string | null
  items: Item[]
}

export function ErasmusExplainer({ title, subtitle, items }: Props) {
  const [open, setOpen] = useState<number | null>(0)
  const uid = useId()
  if (items.length === 0) return null

  return (
    <section className="section section--white">
      <div className="container explainer">
        <div className="explainer__intro" data-reveal>
          <h2 className="section-header__title">{title}</h2>
          {subtitle && <p className="section-header__lede">{subtitle}</p>}
          <a href="https://erasmus-plus.ec.europa.eu" target="_blank" rel="noopener noreferrer" className="section-header__link" style={{ marginTop: 28 }}>
            Official Erasmus+ website <ArrowIcon size={14} direction="up-right" />
          </a>
        </div>

        <div className="accordion" data-reveal data-reveal-delay="1">
          {items.map((item, i) => {
            const isOpen = open === i
            return (
              <div key={i} className={`accordion__item${isOpen ? ' is-open' : ''}`}>
                <h3 className="accordion__heading">
                  <button
                    type="button"
                    className="accordion__trigger"
                    aria-expanded={isOpen}
                    aria-controls={`${uid}-${i}`}
                    onClick={() => setOpen(isOpen ? null : i)}
                  >
                    <span>{item.question}</span>
                    <span className="accordion__icon" aria-hidden="true" />
                  </button>
                </h3>
                <div id={`${uid}-${i}`} className="accordion__panel" role="region" inert={!isOpen}>
                  <div className="accordion__inner">
                    <p>{item.answer}</p>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
