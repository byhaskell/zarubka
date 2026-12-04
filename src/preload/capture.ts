import { contextBridge, ipcRenderer } from 'electron'
import type { CaptureApi } from '../shared/types'

const invoke =
  (name: string) =>
  (...args: unknown[]) =>
    ipcRenderer.invoke(`capture:${name}`, ...args)

const api: CaptureApi = {
  projects: invoke('projects'),
  save: invoke('save'),
  close: invoke('close')
}

contextBridge.exposeInMainWorld('capture', api)
