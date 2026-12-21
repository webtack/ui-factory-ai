import { describe, expect, it } from 'vitest';
import { DEFAULT_PARAMS, readDemoParams } from './params';

describe('readDemoParams', () => {
  it('uses the defaults without input or with malformed input', () => {
    expect(readDemoParams(undefined)).toEqual(DEFAULT_PARAMS);
    expect(readDemoParams('{ nope')).toEqual(DEFAULT_PARAMS);
    expect(DEFAULT_PARAMS).toEqual({ text: 'Зберегти', background: '#1d3557', color: '#ffffff', size: 'normal' });
  });
  it('reads ordered values and defaults the omitted ones', () => {
    expect(readDemoParams('{"text":"Pay","size":"xl"}')).toEqual({ text: 'Pay', background: '#1d3557', color: '#ffffff', size: 'xl' });
    expect(readDemoParams('{"size":"huge","text":""}').size).toBe('normal');
    expect(readDemoParams('{"text":""}').text).toBe('Зберегти');
  });
});
