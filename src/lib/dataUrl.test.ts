import { describe, expect, it } from 'vitest'
import { apiPath, dataUrl } from './dataUrl'

describe('dataUrl', () => {
  it('keeps the static file when no API is set', () => {
    expect(dataUrl('/decks/en-basic-001.json', '')).toBe('/decks/en-basic-001.json')
  })

  it('maps every kind of content file to its API route', () => {
    expect(apiPath('/decks/index.json')).toBe('/v1/decks')
    expect(apiPath('/decks/en-theme-fruits.json')).toBe('/v1/decks/en-theme-fruits')
    expect(apiPath('/courses/index.json')).toBe('/v1/courses')
    expect(apiPath('/courses/ja-basic.json')).toBe('/v1/courses/ja-basic')
    expect(apiPath('/courses/ja-basic.words.json')).toBe('/v1/courses/ja-basic/words')
    expect(apiPath('/grammar/articles.json')).toBe('/v1/grammar/articles')
    expect(apiPath('/sentences/index.json')).toBe('/v1/sentences')
    expect(apiPath('/talk/en-talk-doctor.json')).toBe('/v1/talk/en-talk-doctor')
    expect(apiPath('/words/zh.json')).toBe('/v1/word-info/zh')
    expect(apiPath('/docs/tiktok.json')).toBe('/v1/videos')
  })

  it('prefixes the API address', () => {
    expect(dataUrl('/decks/index.json', 'http://127.0.0.1:8787')).toBe('http://127.0.0.1:8787/v1/decks')
  })
})
