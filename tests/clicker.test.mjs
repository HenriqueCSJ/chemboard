import {test} from 'node:test';
import assert from 'node:assert/strict';
import {keyName, command, assignable} from '../src/clicker.mjs';

test('keyboard clickers use both common pairs and case-independent letters', () => {
  const run = key => command(keyName({key}));
  for (const key of ['PageDown','ArrowDown','ArrowRight','Enter',' ','N','n']) assert.equal(run(key),'next');
  for (const key of ['PageUp','ArrowUp','ArrowLeft','Backspace','P','p']) assert.equal(run(key),'previous');
  for (const key of ['b','B','.']) assert.equal(run(key),'blank');
  for (const key of ['Tab','Unidentified','Dead','Shift','Meta']) assert.equal(run(key),null);
  for (const flag of ['ctrlKey','metaKey','altKey','isComposing']) assert.equal(keyName({key:'n',[flag]:true}),null);
});

test('custom mappings can reverse directions but never hijack presentation controls', () => {
  const keys = {next:'ArrowLeft',previous:'ArrowRight'};
  assert.equal(command('ArrowLeft',keys),'next');
  assert.equal(command('ArrowRight',keys),'previous');
  assert.equal(command('PageUp',keys),'previous');
  assert.equal(command('PageDown',keys),'next');
  for (const [key, action] of [['Escape','exit'],['b','blank'],['.','blank'],['Home','first'],['End','last'],['F5','first'],['f','fullscreen']]){
    assert.equal(assignable(key),false);
    assert.equal(command(key,{next:key}),action);
  }
  assert.equal(assignable('F11'),false);
});
