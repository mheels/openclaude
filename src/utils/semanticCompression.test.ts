import { describe, expect, test } from 'bun:test'
import { semanticCompress } from './semanticCompression.js'

function compress(
  text: string,
  preserveMeaning = true,
  preserveCode = true,
) {
  return semanticCompress(text, {
    targetRatio: 0.5,
    preserveMeaning,
    preserveCode,
  })
}

describe('semanticCompress', () => {
  describe('isCodeLike — embedded structured content detection', () => {
    test('preserves newlines in embedded JSON object with quoted keys', () => {
      const text = `Here is my package.json, preserve it exactly:
{
  "name": "test",
  "scripts": {
    "build": "echo hello"
  }
}`
      const result = compress(text)
      expect(result.compressed).toContain('"name"')
      expect(result.compressed).toContain('"scripts"')
      expect(result.compressed).toContain('"build"')
      expect(result.compressed).toContain('"echo hello"')
    })

    test('preserves newlines in embedded JSON array', () => {
      const text = `The result array:
[
  {
    "id": 1,
    "value": "first"
  },
  {
    "id": 2,
    "value": "second"
  }
]`
      const result = compress(text)
      expect(result.compressed).toContain('"id"')
      expect(result.compressed).toContain('"value"')
    })

    test('preserves newlines in embedded YAML', () => {
      const text = `Here is my config:
name: test
version: 1.0
  nested:
    key: value`
      const result = compress(text)
      expect(result.compressed).toContain('name:')
      expect(result.compressed).toContain('version:')
    })

    test('preserves newlines in embedded code fences', () => {
      const text = `Run this script:
\`\`\`
#!/usr/bin/env bash
echo "hello world"
\`\`\`
Let me know the output.`
      const result = compress(text)
      expect(result.compressed).toContain('#!/usr/bin/env bash')
      expect(result.compressed).toContain('echo "hello world"')
    })
  })

  describe('isCodeLike — full structured content', () => {
    test('preserves whitespace in full JSON starting with {', () => {
      const text = `{
  "name": "test-project",
  "version": "1.0.0"
}`
      const result = compress(text)
      expect(result.compressed).toContain('"version"')
    })

    test('preserves whitespace in full YAML', () => {
      const text = `name: test
version: 1.0`
      const result = compress(text)
      expect(result.compressed).toContain('name:')
      expect(result.compressed).toContain('version:')
    })
  })

  describe('URL preservation with repeated characters', () => {
    test('preserves repeated chars in URLs like --- and v1000', () => {
      const text =
        'Check out https://example.com/releases/v1000/assets/foo---bar for the download'
      const result = compress(text)
      expect(result.compressed).toContain('https://example.com/releases/v1000/assets/foo---bar')
      // The URL should appear exactly as-is, not compressed to v10 or foo-bar
      expect(result.compressed).toContain('v1000')
      expect(result.compressed).toContain('foo---bar')
    })

    test('still compresses repeated chars when there is no URL', () => {
      const text = 'The foo---bar feature is veeeeery slow'
      const result = compress(text)
      expect(result.compressed).toContain('foo-bar')
      expect(result.compressed).toContain('very slow')
    })
  })

  describe('plain text compression still works', () => {
    test('collapses whitespace in conversational text without structured data', () => {
      const text = 'Hello   there!   How   are   you?'
      const result = compress(text)
      expect(result.compressed).toBe('Hello there! How are you?')
    })

    test('still compresses when preserveMeaning is false', () => {
      const text = `Here is my package.json:
{
  "name": "test"
}`
      const result = compress(text, false)
      expect(result.compressed).not.toContain('\n  "name"')
    })
  })
})
