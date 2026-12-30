import test from 'node:test';
import assert from 'node:assert/strict';
import {parseObramaxPrice} from '../src/services/manual-price.js';
test('normaliza preços de Excel e CSV brasileiro',()=>{
  for(const [input,expected] of [[32.99,32.99],['32,99',32.99],['R$ 32,99',32.99],['1.234,56',1234.56],['32.99',32.99],['1.234',1234],['50',50]]) {
    assert.equal(parseObramaxPrice(input),expected);
  }
});
test('preços ausentes ou inválidos não viram preço zero',()=>{
  for (const v of [null,undefined,'','0','-10','texto','1,2,3',Infinity,NaN,0,-10,true,'R$']) assert.equal(parseObramaxPrice(v),null);
});
