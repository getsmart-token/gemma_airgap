export interface ModuleDefinition {
  id: number;
  title: string;
  description: string;
  reward: number; // in $GETS
  requiresOffline: boolean;
}

export const MODULES: Record<number, ModuleDefinition> = {
  1: { id: 1, title: 'The Tech Shaman', description: 'Bypass cloud surveillance to generate a unique Resistance Call-Sign.', reward: 50, requiresOffline: false },
  2: { id: 2, title: 'The Cyber-Nomad', description: 'Locate cryptographic wallet address on the Base network to secure assets.', reward: 50, requiresOffline: false },
  3: { id: 3, title: 'The Desert Hacker', description: 'Master edge AI prompting to extract hidden codes and perform math.', reward: 75, requiresOffline: false },
  4: { id: 4, title: 'The Urban Samurai', description: 'Verify your transactions on BaseScan to prove digital badge authenticity.', reward: 75, requiresOffline: false },
  5: { id: 5, title: 'The Neon Ninja', description: 'Communicate with Gemma entirely offline to generate a secret #OFFLINE-HASH.', reward: 75, requiresOffline: true },
  6: { id: 6, title: 'The Solar Monk', description: 'Spot AI hallucinations by debunking fake news articles using gamer slang.', reward: 75, requiresOffline: false },
  7: { id: 7, title: 'The Tech-Bazaar Trader', description: 'Create analogy explaining NFTs vs liquid $GETS tokens.', reward: 75, requiresOffline: false },
  8: { id: 8, title: 'The Steampunk Scrapper', description: 'Command AI as historical figure to explain complex math concepts.', reward: 75, requiresOffline: false },
  9: { id: 9, title: 'The Street Artist', description: 'Send small supply drop of $GETS to a resistance address.', reward: 100, requiresOffline: false },
  10: { id: 10, title: 'The Prime', description: 'Build a custom AI agent that solves a real problem in your community.', reward: 100, requiresOffline: false }
};

export const getModulesList = () => Object.values(MODULES);
