import { contextBridge } from 'electron'

contextBridge.exposeInMainWorld('zarubka', {})
