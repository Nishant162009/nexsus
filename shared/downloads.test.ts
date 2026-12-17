import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isRiskyFilename, sanitizeFilename } from './downloads.ts'

test('sanitizeFilename removes path tricks and illegal characters', () => {
  for (const evil of ['..\\..\\Windows\\evil.txt', '../../etc/passwd', '/abs/path.txt', '\\\\server\\share\\f.txt']) {
    const out = sanitizeFilename(evil)
    assert.ok(!/[\\/]/.test(out), `${evil} -> ${out}`)
    assert.ok(!out.startsWith('.'), `${evil} -> ${out}`)
  }
  assert.equal(sanitizeFilename('a<b>c:d"e|f?g*h.txt'), 'a_b_c_d_e_f_g_h.txt')
  assert.equal(sanitizeFilename('C:\\Users\\x\\report.pdf'), 'C__Users_x_report.pdf')
})

test('sanitizeFilename handles Windows quirks', () => {
  assert.equal(sanitizeFilename('CON.txt'), '_CON.txt')
  assert.equal(sanitizeFilename('nul'), '_nul')
  assert.equal(sanitizeFilename('com1.tar.gz'), '_com1.tar.gz')
  assert.equal(sanitizeFilename('report.pdf. . '), 'report.pdf')
  assert.equal(sanitizeFilename('.hidden'), 'hidden')
  assert.equal(sanitizeFilename('a\u0000b\u001f.txt'), 'ab.txt')
  assert.equal(sanitizeFilename(''), 'download')
  assert.equal(sanitizeFilename('...'), 'download')
})

test('sanitizeFilename limits length but keeps the extension', () => {
  const out = sanitizeFilename('a'.repeat(400) + '.zip')
  assert.ok(out.length <= 150)
  assert.ok(out.endsWith('.zip'))
})

test('isRiskyFilename flags programs and scripts, including disguised ones', () => {
  for (const f of ['setup.exe', 'run.BAT', 'x.ps1', 'invoice.pdf.exe', 'a.msi', 'b.js', 'c.lnk', 'd.hta']) assert.equal(isRiskyFilename(f), true, f)
  for (const f of ['photo.jpg', 'doc.pdf', 'archive.zip', 'noextension', 'notes.txt', 'exe']) assert.equal(isRiskyFilename(f), false, f)
})

test('disk images, shortcuts, macro files and scripts also need confirmation', () => {
  for (const f of ['setup.iso', 'a.URL', 'book.xlsm', 'tool.py', 'x.vhdx', 'run.cmd']) assert.equal(isRiskyFilename(f), true, f)
  for (const f of ['photo.png', 'notes.txt', 'paper.pdf', 'song.mp3', 'noext']) assert.equal(isRiskyFilename(f), false, f)
})
