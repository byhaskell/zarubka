import qrcode from 'qrcode-generator'
import { expect, test } from 'vitest'
import '../../src/renderer/src/components/QrOverlay'

test('values go into the code as UTF-8, so Cyrillic survives a scan', () => {
  expect(qrcode.stringToBytes('ї')).toEqual([0xd1, 0x97])
})
