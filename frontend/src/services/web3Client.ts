import { BrowserProvider, Contract, formatEther, parseEther } from 'ethers';
import { ATTACKER_ABI, BANK_ABI } from '../data/contractSources';
import { WalletState } from '../types';

declare global {
  interface Window {
    ethereum?: {
      request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
      on?: (event: string, listener: (...args: unknown[]) => void) => void;
      removeListener?: (event: string, listener: (...args: unknown[]) => void) => void;
    };
  }
}

export function getNetworkLabel(chainId: number | null): string {
  if (chainId === null) return 'Not Connected';
  if (chainId === 31337 || chainId === 1337) return 'Localhost (Hardhat)';
  if (chainId === 11155111) return 'Sepolia Testnet';
  if (chainId === 1) return 'Ethereum Mainnet (Blocked for Lab)';
  return `Chain #${chainId}`;
}

export async function connectMetaMask(): Promise<WalletState> {
  if (!window.ethereum) {
    return {
      connected: false,
      address: null,
      chainId: null,
      networkName: 'No Wallet Detected',
      balanceEth: '0.0000',
      error: 'MetaMask not found. Use Local Lab Simulation mode or install MetaMask.',
    };
  }

  try {
    const provider = new BrowserProvider(window.ethereum);
    await provider.send('eth_requestAccounts', []);
    const signer = await provider.getSigner();
    const address = await signer.getAddress();
    const network = await provider.getNetwork();
    const chainId = Number(network.chainId);
    const balance = await provider.getBalance(address);

    return {
      connected: true,
      address,
      chainId,
      networkName: getNetworkLabel(chainId),
      balanceEth: Number(formatEther(balance)).toFixed(4),
      error:
        chainId === 1
          ? 'Mainnet detected. Please switch to Localhost (31337) or Sepolia (11155111).'
          : null,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to connect MetaMask';
    return {
      connected: false,
      address: null,
      chainId: null,
      networkName: 'Error',
      balanceEth: '0.0000',
      error: message,
    };
  }
}

export async function switchToNetwork(target: 'sepolia' | 'localhost'): Promise<void> {
  if (!window.ethereum) throw new Error('MetaMask not installed');
  const chainIdHex = target === 'sepolia' ? '0xaa36a7' : '0x7a69';
  await window.ethereum.request({
    method: 'wallet_switchEthereumChain',
    params: [{ chainId: chainIdHex }],
  });
}

export async function depositLive(contractAddress: string, amountEth: string): Promise<string> {
  if (!window.ethereum) throw new Error('MetaMask not installed');
  const provider = new BrowserProvider(window.ethereum);
  const signer = await provider.getSigner();
  const bank = new Contract(contractAddress, BANK_ABI, signer);
  const tx = await bank.deposit({ value: parseEther(amountEth) });
  const receipt = await tx.wait();
  return receipt?.hash ?? tx.hash;
}

export async function withdrawLive(contractAddress: string): Promise<string> {
  if (!window.ethereum) throw new Error('MetaMask not installed');
  const provider = new BrowserProvider(window.ethereum);
  const signer = await provider.getSigner();
  const bank = new Contract(contractAddress, BANK_ABI, signer);
  const tx = await bank.withdraw();
  const receipt = await tx.wait();
  return receipt?.hash ?? tx.hash;
}

export async function getContractBalanceLive(contractAddress: string): Promise<string> {
  if (!window.ethereum) throw new Error('MetaMask not installed');
  const provider = new BrowserProvider(window.ethereum);
  const bank = new Contract(contractAddress, BANK_ABI, provider);
  const bal = await bank.getBalance();
  return Number(formatEther(bal)).toFixed(4);
}

export async function runLiveAttack(
  attackerAddress: string,
  seedEth: string,
  maxIterations: number
): Promise<string> {
  if (!window.ethereum) throw new Error('MetaMask not installed');
  const provider = new BrowserProvider(window.ethereum);
  const signer = await provider.getSigner();
  const attacker = new Contract(attackerAddress, ATTACKER_ABI, signer);
  const tx = await attacker.attack(maxIterations, { value: parseEther(seedEth) });
  const receipt = await tx.wait();
  return receipt?.hash ?? tx.hash;
}
