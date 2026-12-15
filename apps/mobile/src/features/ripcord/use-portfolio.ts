import { useQuery } from '@tanstack/react-query';
import { useMobileWallet } from '@wallet-ui/react-native-kit';
import type { Portfolio } from '@ripcord/contracts';
import { fetchLivePortfolio } from './api';
import { demoPositions, demoPortfolioTotals } from './demo-data';
import { useRc } from './store';

export function demoPortfolio(): Portfolio {
  return {
    address: 'demo', source: 'demo', fetchedAt: '2026-12-14T09:41:00.000Z', stale: false,
    totalMarketValueUsd: demoPortfolioTotals.market, totalEstimatedExitUsd: demoPortfolioTotals.exit,
    exitGapUsd: demoPortfolioTotals.gapUsd, exitGapPct: demoPortfolioTotals.gapPct,
    positions: demoPositions, partial: false, warnings: ['Illustrative demo portfolio. Not financial advice.'],
  };
}

export function usePortfolio() {
  const { mode } = useRc();
  const wallet = useMobileWallet();
  const address = wallet.account?.address?.toString();
  const live = useQuery({
    queryKey: ['portfolio', address],
    queryFn: () => fetchLivePortfolio(address as string),
    enabled: mode === 'live' && !!address,
    retry: 1,
  });
  if (mode === 'demo') return { data: demoPortfolio(), isLoading: false, isError: false, error: null, refetch: async () => demoPortfolio(), isFetching: false, mode, address } as const;
  return { data: live.data, isLoading: live.isLoading, isError: live.isError, error: live.error, refetch: live.refetch, isFetching: live.isFetching, mode, address } as const;
}
