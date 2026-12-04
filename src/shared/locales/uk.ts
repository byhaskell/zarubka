export const uk = {
  language: {
    label: 'Мова',
    uk: 'УКР',
    en: 'ENG'
  }
} as const

type Widen<T> = { [K in keyof T]: T[K] extends string ? string : Widen<T[K]> }

/** The shape every language must fill: the same keys as `uk`, any text. */
export type Translation = Widen<typeof uk>
