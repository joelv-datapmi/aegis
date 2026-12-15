import { Redirect } from 'expo-router';
import { useRc } from '@/features/ripcord/store';

/** Cold-start entry: "/" has no screen of its own, so route it explicitly. */
export default function Index() {
  const { onboarded } = useRc();
  return <Redirect href={onboarded ? '/overview' : '/onboarding'} />;
}
