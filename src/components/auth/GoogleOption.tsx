import { useEffect, useRef, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import type { TeamMember } from '../../types';
import './google.css';

export type GoogleIdentity = { email: string; picture: string; name: string; credential: string };
type Config = { clientId: string; nonce: string; enabled: boolean; email?: string; hasPassword?: boolean };
type GoogleAPI = {
  initialize(options: {
    client_id: string;
    nonce: string;
    callback: (r: { credential: string }) => void;
  }): void;
  renderButton(el: HTMLElement, options: Record<string, unknown>): void;
};
let sdk: Promise<GoogleAPI> | undefined;
function loadGoogle() {
  return (sdk ??= new Promise<GoogleAPI>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client?hl=en';
    script.async = true;
    script.onload = () =>
      resolve((window as unknown as { google: { accounts: { id: GoogleAPI } } }).google.accounts.id);
    script.onerror = () => {
      sdk = undefined;
      reject(new Error('Google could not load.'));
    };
    document.head.appendChild(script);
  }));
}

export async function googleRequest(action: string, params: Record<string, unknown> = {}) {
  const response = await fetch('/api/google', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...params, action }),
  });
  const data = await response.json();
  if (!response.ok || data.error) throw new Error(data.error || 'Google sign-in failed. Please try again.');
  return data;
}

type Props = {
  actor?: string;
  registering?: boolean;
  onPending?: (value: GoogleIdentity) => void;
  onLogin?: (user: TeamMember) => void;
  onStatus?: (hasPassword: boolean) => void;
  onBusy: (value: boolean) => void;
  disabled: boolean;
};

export function GoogleOption(props: Props) {
  const { actor, registering, disabled } = props;
  const [config, setConfig] = useState<Config>();
  const [pending, setPending] = useState<GoogleIdentity>();
  const [error, setError] = useState('');
  const [password, setPassword] = useState('');
  const button = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      googleRequest('config', { actor })
        .then((data: Config) => {
          if (active && data.enabled) {
            setConfig(data);
            if (actor) latest.current.onStatus?.(data.hasPassword !== false);
          }
        })
        .catch(() => {
          /* Password sign-in stays available offline. */
        });
    }, 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [actor]);
  useEffect(() => {
    const target = button.current;
    if (!target || !config || config.email || pending) return;
    let active = true;
    let working = false;
    let observer: ResizeObserver | undefined;
    let timer: number | undefined;
    loadGoogle()
      .then((api) => {
        if (!active) return;
        api.initialize({
          client_id: config.clientId,
          nonce: config.nonce,
          callback: async ({ credential }) => {
            if (!active || working || latest.current.disabled) return;
            working = true;
            latest.current.onBusy(true);
            setError('');
            try {
              const data = await googleRequest(actor ? 'preview' : 'signin', { credential, actor });
              if (!active) return;
              if (data.user) latest.current.onLogin?.(data.user);
              else if (data.identity) {
                const identity = { ...data.identity, credential };
                if (actor) setPending(identity);
                else latest.current.onPending?.(identity);
              }
            } catch (e) {
              if (active) setError(e instanceof Error ? e.message : 'Please try again.');
            } finally {
              working = false;
              if (active) latest.current.onBusy(false);
            }
          },
        });
        // Google sizes its iframe at render time. Refit it after rotation or a panel resize.
        let renderedWidth = 0;
        const render = () => {
          const width = Math.min(400, target.clientWidth || 300);
          if (!active || width === renderedWidth) return;
          renderedWidth = width;
          target.replaceChildren();
          api.renderButton(target, {
            type: 'standard',
            size: 'large',
            theme: 'filled_black',
            shape: 'pill',
            logo_alignment: 'center',
            locale: 'en',
            text: registering ? 'signup_with' : 'continue_with',
            width,
          });
        };
        render();
        if (typeof ResizeObserver !== 'undefined') {
          observer = new ResizeObserver(() => {
            window.clearTimeout(timer);
            timer = window.setTimeout(render, 120);
          });
          observer.observe(target);
        }
      })
      .catch(() => {
        if (active) setError('Google could not load. Check your connection or use your username.');
      });
    return () => {
      active = false;
      observer?.disconnect();
      window.clearTimeout(timer);
      target.replaceChildren();
    };
  }, [config, actor, registering, pending]);
  if (!config) return null;
  return (
    <div className="google-option">
      {actor && (
        <strong className="google-heading">
          {config.email && <CheckCircle2 size={17} aria-hidden="true" />}
          {config.email ? 'Google connected' : 'Connect Google'}
        </strong>
      )}
      {config.email ? (
        <span className="google-address">{config.email}</span>
      ) : pending ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (disabled) return;
            props.onBusy(true);
            setError('');
            try {
              const result = await googleRequest('link', {
                actor,
                credential: pending.credential,
                currentPassword: password,
              });
              setConfig({ ...config, email: result.email });
              setPending(undefined);
            } catch (e) {
              setError(e instanceof Error ? e.message : 'Please try again.');
            } finally {
              setPassword('');
              props.onBusy(false);
            }
          }}
        >
          <span>Connect {pending.email} to this worship account?</span>
          <label>
            Current worship password
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </label>
          <button disabled={disabled}>Confirm connection</button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              setPending(undefined);
              setPassword('');
              setError('');
            }}
          >
            Cancel
          </button>
        </form>
      ) : (
        <div className="google-target" ref={button} inert={disabled} />
      )}
      {error && <span role="alert">{error}</span>}
      {!actor && <span className="google-divider">{registering ? 'or create a username' : 'or use your username'}</span>}
    </div>
  );
}
