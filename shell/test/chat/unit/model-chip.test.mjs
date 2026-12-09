// @ts-check
// VIBE_REDESIGN_PLAN A1, the pure halves of ui/model-chip.mjs: the short name a chip shows, the model behind an id,
// and the dot's colour. The chip itself, its menu and a pick through it: the harness's k38.
import assert from 'node:assert/strict';
import { shortName, nameOf, chipState } from '../../../renderer/chat/ui/model-chip.mjs';

export default (/** @type {any} */ test) => {
  test('model-chip: the short name stops before " · " (the quantization stays in the menu)', () => {
    assert.equal(shortName('Qwen3.6 35B-A3B · NVFP4'), 'Qwen3.6 35B-A3B');
    assert.equal(shortName('Qwen3.8-27B-UD-Q2_K_XL'), 'Qwen3.8-27B-UD-Q2_K_XL');
    assert.equal(shortName(' · only after'), '· only after', 'nothing before the dot: the whole name');
    assert.equal(shortName(null), '');
  });

  test('model-chip: the model behind an id, from the farm\'s models; none when it is the id itself or unknown', () => {
    const caps = { models: [{ id: 'assistant', underlying: 'Qwen3.6 35B-A3B · NVFP4' }, { id: 'gemma4:12b', underlying: 'gemma4:12b' }, { id: 'bare' }] };
    assert.equal(nameOf(caps, 'assistant'), 'Qwen3.6 35B-A3B · NVFP4');
    assert.equal(nameOf(caps, 'gemma4:12b'), null);
    assert.equal(nameOf(caps, 'bare'), null);
    assert.equal(nameOf(caps, 'absent'), null);
    assert.equal(nameOf(null, 'assistant'), null);
  });

  test('model-chip: the dot is green with a free seat, amber when full, busy or locked, grey with no farm or a quiet one', () => {
    const farm = { present: true, seats: { used: 1, slots: 2 } };
    assert.equal(chipState(farm, []), 'ready');
    assert.equal(chipState({ ...farm, seats: { used: 2, slots: 2 } }, []), 'busy', 'every seat taken');
    assert.equal(chipState(farm, [{ id: 'busy' }]), 'busy');
    assert.equal(chipState(farm, [{ id: 'key' }]), 'busy', 'its password needed');
    assert.equal(chipState(farm, [{ id: 'silent' }, { id: 'busy' }]), 'off', 'a farm gone quiet says so first');
    assert.equal(chipState({ present: false }, []), 'off');
    assert.equal(chipState(null, []), 'off');
  });
};
