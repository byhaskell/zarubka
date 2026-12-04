import i18n from './i18n'

/** Text for an IPC call that threw, e.g. a disk error in main. */
export function failure(err: unknown): string {
  const message = (err as Error)?.message ?? String(err)
  // Electron prefixes main-process errors with "Error invoking remote method '…': Error: "
  return i18n.t('failure', {
    message: message.replace(/^Error invoking remote method '[^']+': (\w*Error: )?/, '')
  })
}
