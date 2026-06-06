import { describe, expect, it } from 'vitest'
import { typeIs } from '../../packages/type-is/src'

describe('typeIs', () => {
  it('should return false when value is falsy', () => {
    expect(typeIs('')).toBe(false)
    // @ts-expect-error invalid type
    expect(typeIs(null)).toBe(false)
    // @ts-expect-error invalid type
    expect(typeIs(undefined)).toBe(false)
  })

  it('should return value if types are empty', () => {
    expect(typeIs('application/json')).toBe('application/json')
  })

  it("shouldn't depend on case", () => {
    expect(typeIs('Application/Json')).toBe('application/json')
  })

  it('should return value if types are empty', () => {
    expect(typeIs('application/json', ...['application/json'])).toBe('application/json')
  })

  it('should return value if matched type starts with plus', () => {
    expect(typeIs('application/ld+json', '+json')).toBe('application/ld+json')
  })

  it('should return false if there is no match', () => {
    expect(typeIs('application/ld+json', 'application/javascript')).toBe(false)
  })

  it('should return false if there is no match', () => {
    expect(typeIs('text/html', 'application/javascript')).toBe(false)
  })

  it('should return matched value for urlencoded shorthand', () => {
    expect(typeIs('application/x-www-form-urlencoded', 'urlencoded')).toBe('urlencoded')
  })

  it('should return matched value for urlencoded shorthand', () => {
    expect(typeIs('multipart/form-data', 'multipart')).toBe('multipart')
  })

  it('should return false if types are not strings', () => {
    // @ts-expect-error invalid type
    expect(typeIs('multipart/form-data', false)).toBe(false)
    // @ts-expect-error invalid type
    expect(typeIs('multipart/form-data', null)).toBe(false)
    // @ts-expect-error invalid type
    expect(typeIs('multipart/form-data', undefined)).toBe(false)
  })

  it('should return false if expected type has wrong format', () => {
    expect(typeIs('multipart/form-data', 'application/javascript/wrong')).toBe(false)
  })
  it('should return false if the input is not a string', () => {
    const value: Record<number, string> = { 1: 'test' }
    expect(typeIs(value as unknown as string)).toBe(false)
  })
  it('should return the same type as input if the type is not normalized', () => {
    expect(typeIs('text/html', 'file.html')).toBe('file.html')
  })
  it('should match wildcard subtype', () => {
    expect(typeIs('text/html', 'text/*')).toBe('text/html')
  })
  it('should match wildcard type', () => {
    expect(typeIs('text/html', '*/*')).toBe('text/html')
  })
  it('should not match wildcard type with different subtype', () => {
    expect(typeIs('text/html', '*/json')).toBe(false)
  })
  it('should match suffix wildcard *+json', () => {
    expect(typeIs('application/vnd.api+json', '*/*+json')).toBe('application/vnd.api+json')
  })
  it('should not match suffix wildcard when suffix differs', () => {
    expect(typeIs('application/vnd.api+xml', '*/*+json')).toBe(false)
  })
  it('should return normalized value for wildcard match', () => {
    expect(typeIs('Application/JSON', '*/*')).toBe('application/json')
  })
  it('should handle types with parameters', () => {
    expect(typeIs('text/html; charset=utf-8', 'text/html')).toBe('text/html')
  })
  it('should return false when content type throws on parse', () => {
    expect(typeIs('invalid-content-type', 'text/html')).toBe(false)
  })
})
