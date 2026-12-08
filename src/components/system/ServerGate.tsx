import type * as React from 'react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useAuth } from '../../context/AuthContext';
import { HEALTH_RECHECK_MS, isMaintenancePreview } from '../../config/maintenance';
import { SERVER_DOWN_EVENT, isServerReachable } from '../../services/health';
import { PageLoader } from '../ui/PageLoader';
import Maintenance from '../../pages/system/Maintenance';

type State = 'checking' | 'up' | 'down';

/**
 * Sits in front of the whole app. Before the login page opens it checks that the server is up;
 * if it is not, the Maintenance page is shown instead of the login page. When the server is back
 * the login page appears by itself. A signed-in person is not interrupted.
 */
const ServerGate: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const preview = isMaintenancePreview();
  const [state, setState] = useState<State>(preview ? 'down' : user ? 'up' : 'checking');
  // down because a sign-in came back with a gateway error: the quick check cannot see that, so the person re-checks by hand
  const fromSignIn = useRef(false);

  useEffect(() => {
    if (preview || state !== 'checking') return;
    let alive = true;
    void isServerReachable().then((ok) => {
      if (alive) setState(ok ? 'up' : 'down');
    });
    return () => {
      alive = false;
    };
  }, [preview, state]);

  useEffect(() => {
    if (preview) return;
    const onDown = () => {
      fromSignIn.current = true;
      setState('down');
    };
    window.addEventListener(SERVER_DOWN_EVENT, onDown);
    return () => window.removeEventListener(SERVER_DOWN_EVENT, onDown);
  }, [preview]);

  useEffect(() => {
    if (preview || state !== 'down') return;
    const id = window.setInterval(() => {
      if (fromSignIn.current) return;
      void isServerReachable().then((ok) => {
        if (ok) setState('up');
      });
    }, HEALTH_RECHECK_MS);
    return () => window.clearInterval(id);
  }, [preview, state]);

  const recheck = useCallback(async (): Promise<boolean> => {
    if (preview) return false;
    const ok = await isServerReachable();
    if (ok) {
      fromSignIn.current = false;
      setState('up');
    }
    return ok;
  }, [preview]);

  if (state === 'checking') return <PageLoader full />;
  if (state === 'down') return <Maintenance onCheck={recheck} />;
  return <>{children}</>;
};

export default ServerGate;
