import { describe, expect, it } from 'vitest'
import { greetingName } from './greeting-name'

describe('greetingName', () => {
  it.each([
    ['MR JOSEPH T EXAMPLE', 'Joseph'],
    ['Wesley Smith', 'Wesley'],
    ['mrs. jane doe', 'Jane'],
    ['Mr Smith', 'Mr Smith'],
    ['MR J EXAMPLE', 'Mr Example'],
    ['Mr & Mrs Smith', 'Mr & Mrs Smith'],
    ['DR SARAH-JANE COLE', 'Sarah-Jane'],
    ["O'NEIL BYRNE", "O'Neil"],
    ['McKenzie Ray', 'McKenzie'],
    ['J Smith', 'J Smith'],
    ['Mr', 'there'],
    ['  ', 'there'],
    [null, 'there'],
  ])('%s is greeted as %s', (typed, greeted) => expect(greetingName(typed)).toBe(greeted))
})
