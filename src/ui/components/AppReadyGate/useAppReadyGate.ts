import * as SplashScreen from 'expo-splash-screen';
import { useRef } from 'react';

import { getEnv } from '@/constants/env';
import { useAppBootstrap } from '@/hooks/useAppBootstrap';

/** Bootstrap readiness plus a layout handler that hides the native splash exactly once. */
export function useAppReadyGate() {
  // Validate the env during render, not at import: a missing or non-https value throws here, and
  // the throw reaches AppErrorBoundary, which hides the splash and shows the message (it names
  // the variable, never its value). Cheap: it only checks inlined constants.
  getEnv();

  const ready = useAppBootstrap();
  const hidden = useRef(false);

  const onLayout = () => {
    if (hidden.current) return;
    hidden.current = true;
    SplashScreen.hide();
  };

  return { ready, onLayout };
}
