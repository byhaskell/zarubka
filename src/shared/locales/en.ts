import type { Translation } from './uk'

export const en: Translation = {
  language: {
    label: 'Language',
    uk: 'УКР',
    en: 'ENG'
  },
  failure: 'Failed: {{message}}',
  main: {
    tray: {
      unlock: 'Unlock…',
      show: 'Show window',
      lock: 'Lock',
      quit: 'Quit'
    },
    dialog: {
      saveRecoveryKey: 'Save recovery key',
      recoveryKeyFile: 'Zarubka: recovery key',
      importNotes: 'Import notes',
      textNotes: 'Text notes',
      importEncrypted: 'Import encrypted file',
      exportMarkdown: 'Export to Markdown',
      exportEncrypted: 'Export to encrypted file',
      backupFolder: 'Auto-backup folder'
    },
    error: {
      tooManyFiles: 'Up to {{max}} files at a time',
      fileTooBig: '{{name}}: the file is larger than {{mb}} MB',
      filesTooBig: 'Together the files are larger than {{mb}} MB'
    },
    touchId: {
      // macOS shows it as “Zarubka is trying to open your notes”
      reason: 'open your notes',
      sealFailed: 'Touch ID: the Secure Enclave key was not created'
    }
  }
}
