// Copyright (c) 2016-present Knuth Project developers.
// Distributed under the MIT software license, see the accompanying
// file COPYING or http://www.opensource.org/licenses/mit-license.php.

import { Script, Opcode, RuleFork, ScriptUpgrades, Transaction, OutputPoint, Input, Output, Program, free } from '..';
import { bytesToHexStr, decodeHash, hexStrToBytes } from '..';

const noRules = RuleFork.noRules;
const allRules = RuleFork.allRules;
const bip16_rule = RuleFork.bip16Rule;
const bip30_rule = RuleFork.bip30Rule;
const bip34_rule = RuleFork.bip34Rule;
const bip65_rule = RuleFork.bip65Rule;
const bip66_rule = RuleFork.bip66Rule;
const bip112_rule = RuleFork.bip112Rule;


function createScript(hex: string): Script | undefined {
    const bytes = hexStrToBytes(hex);
    return Script.fromData(bytes, true);
}

describe('Program', () => {

    it('Should create a program from a script string and verify its properties', () => {
        const scriptStr = "[68656c6c6f]";
        const script = Script.fromString(scriptStr);
        expect(script).toBeDefined();
        if ( ! script) {
            return;
        }

        const program = new Program(script);
        expect(program.valid).toBe(true);
        expect(program.evaluate()).toBe(0);
        expect(program.size).toBe(1);
        expect(bytesToHexStr(program.item(0))).toEqual('68656c6c6f');
    });

    it('Should handle a script string with numeric data and verify the program', () => {
        const scriptStr = "16909060";       // 0x01020304
        const script = Script.fromString(scriptStr);
        expect(script).toBeDefined();
        if ( ! script) {
            return;
        }

        const program = new Program(script);
        expect(program.valid).toBe(true);
        expect(program.evaluate()).toBe(0);
        expect(program.size).toBe(1);
        expect(bytesToHexStr(program.item(0))).toEqual('04030201');
    });

    it('Should evaluate a script with hash160 operation and verify the result', () => {
        const scriptStr = "[68656c6c6f] hash160";
        const script = Script.fromString(scriptStr);
        expect(script).toBeDefined();
        if ( ! script) {
            return;
        }

        const program = new Program(script);
        expect(program.valid).toBe(true);
        expect(program.evaluate()).toBe(0);
        expect(program.size).toBe(1);
        expect(bytesToHexStr(program.item(0))).toEqual('b6a9c8c230722b7c748331a8b450f05566dc7d0f');
    });



    it('Should evaluate a complex script and verify the final result', () => {
        // bitAuthBasicExample
        const scriptStr =
            "[68656c6c6f] " + // <'hello'>
            "[f09f8c8e] "   + // <'🌎'>
            "cat " +
            "hash160 " +
            "[fec6d89ec9eb8665b1fd48c9e7ff2aa2aaf2a200] " +
            "equal " +
            "2 " +
            "add ";

        const script = Script.fromString(scriptStr);
        expect(script).toBeDefined();
        if ( ! script) {
            return;
        }

        const program = new Program(script);
        expect(program.valid).toBe(true);
        expect(program.evaluate()).toBe(0);
        expect(program.size).toBe(1);
        expect(bytesToHexStr(program.item(0))).toEqual('03');
    });


});

describe('Program: the output an input spends', () => {
    const spentHash = decodeHash('000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f');
    let lockingScript: Script;
    // OP_0 OP_UTXOVALUE: the value of the output the first input spends
    let readsSpentValue: Script;

    beforeAll(() => {
        lockingScript = Script.fromData(hexStrToBytes('76a91406ccef231c2db72526df9338894ccf9355e8f12188ac'), false) as Script;
        readsSpentValue = Script.fromData(hexStrToBytes('00c6'), false) as Script;
    });

    function spentValueSeenBy(previousOutput: OutputPoint): string {
        const tx = new Transaction(2, 0, [new Input(previousOutput, new Script(new Uint8Array(0), false), 0xffffffff)], [new Output(1000n, lockingScript)]);
        const program = new Program(readsSpentValue, tx, 0, ScriptUpgrades.bchLeibniz, 20000n);
        try {
            expect(program.evaluate()).toBe(0);
            expect(program.size).toBe(1);
            return bytesToHexStr(program.item(0));
        } finally {
            program.dispose();
        }
    }

    it('Should let a script read the value of the cached output', () => {
        const previousOutput = new OutputPoint(spentHash, 0);
        previousOutput.cachedOutput = new Output(20000n, lockingScript);
        expect(spentValueSeenBy(previousOutput)).toEqual('204e');
    });

    it('Should let a script see that the output is not known when none is cached', () => {
        // -1 as a script number
        expect(spentValueSeenBy(new OutputPoint(spentHash, 0))).toEqual('81');
    });

    for (const value of [undefined, 0n, 20000n]) {
        for (const destroy of [false, true]) {
            it(`Should round-trip a cached output of ${value} (destroy=${destroy})`, () => {
                const point = new OutputPoint(spentHash, 0);
                if (value !== undefined) {
                    point.cachedOutput = new Output(value, lockingScript);
                }
                const native = point.toNative();
                let restored: OutputPoint;
                try {
                    restored = OutputPoint.fromNative(native, destroy);
                    if (!destroy) {
                        expect(native.index()).toBe(0);
                        expect(native.cachedOutput().isValid()).toBe(value !== undefined);
                    }
                } finally {
                    if (!destroy) {
                        free(native);
                    }
                }
                // Read the result after the native parent has been released.
                expect(restored.hash).toEqual(spentHash);
                expect(restored.index).toBe(0);
                if (value === undefined) {
                    expect(restored.cachedOutput).toBeUndefined();
                } else {
                    expect(restored.cachedOutput?.value).toBe(value);
                    expect(restored.cachedOutput?.toData(true)).toEqual(point.cachedOutput!.toData(true));
                }
            });
        }
    }

    for (const value of [undefined, 20000n]) {
        it(`Should preserve a spent output of ${value} through a native transaction`, () => {
            const point = new OutputPoint(spentHash, 0);
            if (value !== undefined) {
                point.cachedOutput = new Output(value, lockingScript);
            }
            const tx = new Transaction(2, 0,
                [new Input(point, new Script(new Uint8Array(0), false), 0xffffffff)],
                [new Output(1000n, lockingScript)]);
            const restored = Transaction.fromNative(tx.toNative(), true);
            const previousOutput = restored.inputs![0].previousOutput!;
            expect(previousOutput.cachedOutput?.value).toBe(value);
            if (value === undefined) {
                expect(previousOutput.cachedOutput).toBeUndefined();
            }
            expect(spentValueSeenBy(previousOutput)).toEqual(value === undefined ? '81' : '204e');
        });
    }

    it('Should keep the cached output on the JavaScript object after converting it', () => {
        const previousOutput = new OutputPoint(spentHash, 0);
        const cached = new Output(20000n, lockingScript);
        previousOutput.cachedOutput = cached;
        spentValueSeenBy(previousOutput);
        expect(previousOutput.cachedOutput).toBe(cached);
    });
});
