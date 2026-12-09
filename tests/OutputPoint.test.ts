// Copyright (c) 2016-present Knuth Project developers.
// Distributed under the MIT software license, see the accompanying
// file COPYING or http://www.opensource.org/licenses/mit-license.php.

import { Input, Output, OutputPoint, RuleFork, Script, Transaction } from '..';
import { bytesToHexStr, hexStrToBytes } from '..';
import { decodeHash } from '..';

const noRules = RuleFork.noRules;
const allRules = RuleFork.allRules;
const bip16_rule = RuleFork.bip16Rule;
const bip30_rule = RuleFork.bip30Rule;
const bip34_rule = RuleFork.bip34Rule;
const bip65_rule = RuleFork.bip65Rule;
const bip66_rule = RuleFork.bip66Rule;
const bip112_rule = RuleFork.bip112Rule;

const hash1 = decodeHash('000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f');
const valid_raw_output_point = '000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f00000015';

describe('OutputPoint', () => {

    it('Should be invalid by default', () => {
        const point = new OutputPoint();
        expect(point.valid).toBe(false);
    });

    it('Should be valid if hash is not 32\'s zero', () => {
        const index = 1234;
        const point = new OutputPoint(hash1, index);
        expect(point.valid).toBe(true);
        expect(point.hash).toBe(hash1);
        expect(point.index).toBe(index);
    });

    it('Should keep its cached output when it goes to native and comes back', () => {
        const lock = Script.fromData(hexStrToBytes('76a914' + '11'.repeat(20) + '88ac'), false)!;
        const point = new OutputPoint(hash1, 3);
        point.cachedOutput = new Output(20000n, lock);
        const back = OutputPoint.fromNative(point.toNative(), true);
        expect(back.index).toBe(3);
        expect(back.cachedOutput).toBeDefined();
        expect(bytesToHexStr(back.cachedOutput!.toData(true))).toBe(bytesToHexStr(point.cachedOutput.toData(true)));
    });

    it('Should have no cached output after a round trip when it had none', () => {
        const back = OutputPoint.fromNative(new OutputPoint(hash1, 3).toNative(), true);
        expect(back.cachedOutput).toBeUndefined();
    });

    it('Should keep the cached output of an input when a transaction goes to native and comes back', () => {
        const lock = Script.fromData(hexStrToBytes('76a914' + '11'.repeat(20) + '88ac'), false)!;
        const point = new OutputPoint(hash1, 1);
        point.cachedOutput = new Output(5n, lock);
        const tx = new Transaction(2, 0, [new Input(point, new Script(new Uint8Array(0), false), 0)], [new Output(1n, lock)]);
        const back = Transaction.fromNative(tx.toNative(), true);
        expect(back.inputs![0].previousOutput!.cachedOutput?.value).toBe(5n);
        const parsed = Transaction.fromData(tx.toData(true))!;
        expect(parsed.inputs![0].previousOutput!.cachedOutput).toBeUndefined();
    });

});
