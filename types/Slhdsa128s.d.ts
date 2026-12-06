// Copyright (c) 2016-present Knuth Project developers.
// Distributed under the MIT software license, see the accompanying
// file COPYING or http://www.opensource.org/licenses/mit-license.php.

export interface Slhdsa128sKeyPair {
    secretKey: Uint8Array;
    publicKey: Uint8Array;
}
export declare class Slhdsa128s {
    static readonly seedSize = 16;
    static readonly publicKeySize = 32;
    static readonly secretKeySize = 64;
    static readonly signatureSize = 7856;
    static readonly maxContextSize = 255;
    static generateKeyPair(secretSeed: Uint8Array, secretPrf: Uint8Array, publicSeed: Uint8Array): Slhdsa128sKeyPair;
    static sign(secretKey: Uint8Array, message: Uint8Array, context?: Uint8Array, randomness?: Uint8Array): Uint8Array | undefined;
    static verify(publicKey: Uint8Array, signature: Uint8Array, message: Uint8Array, context?: Uint8Array): boolean;
}
export default Slhdsa128s;
