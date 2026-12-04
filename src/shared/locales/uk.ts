export const uk = {
  language: {
    label: 'Мова',
    uk: 'УКР',
    en: 'ENG'
  },
  failure: 'Не вдалося: {{message}}',
  main: {
    tray: {
      unlock: 'Розблокувати…',
      show: 'Показати вікно',
      lock: 'Заблокувати',
      quit: 'Завершити'
    },
    dialog: {
      saveRecoveryKey: 'Зберегти ключ відновлення',
      recoveryKeyFile: 'Zarubka: ключ відновлення',
      importNotes: 'Імпорт нотаток',
      textNotes: 'Текстові нотатки',
      importEncrypted: 'Імпорт зашифрованого файлу',
      exportMarkdown: 'Експорт у Markdown',
      exportEncrypted: 'Експорт у зашифрований файл',
      backupFolder: 'Тека для автобекапу'
    },
    error: {
      tooManyFiles: 'За раз можна імпортувати до {{max}} файлів',
      fileTooBig: '{{name}}: файл більший за {{mb}} МБ',
      filesTooBig: 'Разом файли більші за {{mb}} МБ'
    },
    touchId: {
      reason: 'відкрити нотатки',
      sealFailed: 'Touch ID: ключ у Secure Enclave не створився'
    }
  }
} as const

type Widen<T> = { [K in keyof T]: T[K] extends string ? string : Widen<T[K]> }

/** The shape every language must fill: the same keys as `uk`, any text. */
export type Translation = Widen<typeof uk>
