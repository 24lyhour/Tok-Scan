import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'

import { findPhoto, readImportZip } from './zip'

const zipOf = async (files: Record<string, string>) => {
     const zip = new JSZip()
     for (const [path, text] of Object.entries(files)) zip.file(path, text)
     return new File([await zip.generateAsync({ type: 'uint8array' })], 'menu.zip')
}

describe('Import from Excel: a .zip from Export to Excel', () => {
     it('finds the spreadsheet and the photos, leaving out macOS extras', async () => {
          const read = await readImportZip(
               await zipOf({
                    'tok-scan-menu-2026-12-11.xlsx': 'sheet',
                    'photos/12-fish-amok.jpg': 'jpg',
                    'photos/13-lok-lak.PNG': 'png',
                    'photos/notes.txt': 'not a photo',
                    '__MACOSX/photos/._12-fish-amok.jpg': 'junk',
               }),
          )
          expect(read?.sheet.name).toBe('tok-scan-menu-2026-12-11.xlsx')
          expect(await read?.sheet.text()).toBe('sheet')
          expect([...read!.photos.keys()].sort()).toEqual([
               'photos/12-fish-amok.jpg',
               'photos/13-lok-lak.png',
          ])
          const photo = findPhoto(read!.photos, 'photos/13-lok-lak.png')
          expect(photo?.type).toBe('image/png')
          expect(photo?.name).toBe('13-lok-lak.png')
     })

     it('still finds the photos after the zip was unpacked and packed again into a folder', async () => {
          const read = await readImportZip(
               await zipOf({
                    'my menu/tok-scan-menu.xlsx': 'sheet',
                    'my menu/photos/12-fish-amok.jpg': 'jpg',
               }),
          )
          expect(findPhoto(read!.photos, 'photos/12-Fish-Amok.jpg')?.type).toBe('image/jpeg')
          expect(findPhoto(read!.photos, 'photos/99-missing.jpg')).toBeNull()
          expect(findPhoto(read!.photos, '')).toBeNull()
     })

     it('is null without a spreadsheet inside', async () => {
          expect(await readImportZip(await zipOf({ 'photos/a.jpg': 'jpg' }))).toBeNull()
     })
})
