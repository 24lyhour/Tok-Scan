/**
 * A real PNG of about `bytes` size, for upload tests: random pixels don't compress, so the file
 * is as big as its pixels (width × height × 3).
 */
import { randomBytes } from 'node:crypto'
import { crc32, deflateSync } from 'node:zlib'

function chunk(type: string, data: Buffer): Buffer {
     const length = Buffer.alloc(4)
     length.writeUInt32BE(data.length)
     const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
     const crc = Buffer.alloc(4)
     crc.writeUInt32BE(crc32(body))
     return Buffer.concat([length, body, crc])
}

export function noisyPng(bytes: number): Buffer {
     const side = Math.ceil(Math.sqrt(bytes / 3))
     const header = Buffer.alloc(13)
     header.writeUInt32BE(side, 0)
     header.writeUInt32BE(side, 4)
     header.writeUInt8(8, 8) // bit depth
     header.writeUInt8(2, 9) // colour type: RGB
     // Each row: filter byte 0 + random RGB pixels
     const rows = Buffer.concat(
          Array.from({ length: side }, () =>
               Buffer.concat([Buffer.alloc(1), randomBytes(side * 3)]),
          ),
     )
     return Buffer.concat([
          Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
          chunk('IHDR', header),
          chunk('IDAT', deflateSync(rows, { level: 0 })),
          chunk('IEND', Buffer.alloc(0)),
     ])
}
