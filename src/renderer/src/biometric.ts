import type { AppStatus } from '../../shared/types'

export function biometricLabel(status: AppStatus): string {
  return status.platform === 'win32' ? 'Windows Hello' : 'Touch ID'
}
