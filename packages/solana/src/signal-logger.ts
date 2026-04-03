import { createHash } from 'node:crypto';
import {
  Connection,
  PublicKey,
  Transaction,
  TransactionInstruction,
} from '@solana/web3.js';
import { signSolanaTransaction } from './ows-wallet.js';

const MEMO_PROGRAM_ID = new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr');

export interface SignalLogInput {
  token: string;
  tokenAddress: string;
  direction: 'buy' | 'sell';
  confidence: number;
  thesis: string;
  invalidation: string;
  createdAt: Date;
}

interface SignalLogResult {
  signature: string;
  thesisHash: string;
}

export async function logSignalOnChain(
  signal: SignalLogInput,
  heliusRpcUrl: string,
  owsLoggerWalletName: string,
  owsLoggerApiToken: string
): Promise<SignalLogResult> {
  const connection = new Connection(heliusRpcUrl);

  const thesisData = JSON.stringify({
    token: signal.token,
    tokenAddress: signal.tokenAddress,
    direction: signal.direction,
    confidence: signal.confidence,
    thesis: signal.thesis,
    invalidation: signal.invalidation,
  });

  const thesisHash = createHash('sha256').update(thesisData).digest('hex');

  const memo = JSON.stringify({
    v: 1,
    t: signal.tokenAddress,
    d: signal.direction,
    c: signal.confidence,
    h: thesisHash,
    ts: signal.createdAt.toISOString(),
  });

  const instruction = new TransactionInstruction({
    keys: [],
    programId: MEMO_PROGRAM_ID,
    data: Buffer.from(memo, 'utf-8'),
  });

  const transaction = new Transaction().add(instruction);
  transaction.recentBlockhash = (await connection.getLatestBlockhash()).blockhash;

  const txHex = Buffer.from(
    transaction.serialize({ requireAllSignatures: false })
  ).toString('hex');

  const { signature } = signSolanaTransaction(owsLoggerWalletName, txHex, owsLoggerApiToken);

  return { signature, thesisHash };
}
