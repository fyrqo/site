import { expect, test } from 'bun:test'
import { htmlText } from './html-text.ts'

test('heading HTML becomes the text a reader sees', () => {
  expect(htmlText('Why it&#39;s fast')).toBe("Why it's fast")
  expect(htmlText('<code>&lt;Image&gt;</code> &amp; <em>srcset</em>')).toBe('<Image> & srcset')
  expect(htmlText('&quot;a&quot; &#x2014; b')).toBe('"a" — b')
  expect(htmlText('&unknown; &#99999999;')).toBe('&unknown; &#99999999;')
})
