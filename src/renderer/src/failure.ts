/** Text for an IPC call that threw, e.g. a disk error in main. */
export function failure(err: unknown): string {
  const message = (err as Error)?.message ?? String(err)
  // Electron prefixes main-process errors with "Error invoking remote method '…': Error: "
  return `Не вдалося: ${message.replace(/^Error invoking remote method '[^']+': (\w*Error: )?/, '')}`
}
