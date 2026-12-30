import { useEffect, useState } from 'react';
import { aiUnavailable, localAi } from '@/services/schedulerAi';
import { useAccount } from '@/store/AccountContext';

export function useAiStatus() {
  const account = useAccount();
  const client = account?.client;
  const [message, setMessage] = useState(() => aiUnavailable(client));
  useEffect(() => {
    let timer: number;
    const check = () => {
      window.clearTimeout(timer);
      const reason = aiUnavailable(client);
      setMessage(reason);
      if (reason && navigator.onLine) timer = window.setTimeout(check, 1000);
    };
    check();
    const events = ['online', 'offline', 'scheduler-ai-status'];
    events.forEach(name => window.addEventListener(name, check));
    return () => {
      window.clearTimeout(timer);
      events.forEach(name => window.removeEventListener(name, check));
    };
  }, [client]);
  return { client, message, available: account ? !account.session.user.is_anonymous : localAi };
}
