import { Redirect } from 'expo-router';

export default function IndexScreen() {
  // TODO(Phase 3): replace this target with an auth gate
  return <Redirect href="/(app)/(tabs)/feed" />;
}
