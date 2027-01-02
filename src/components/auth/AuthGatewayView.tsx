import React, { useState, useEffect } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  AtSign,
  Lock,
  User,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  LoaderCircle,
  type LucideIcon,
  Download,
  KeyRound,
  Mail,
  X,
} from 'lucide-react';
import { useWorship } from '../../context/WorshipContext';
import { AuthService } from '../../services/auth';
import './gateway.css';
import { GoogleOption, googleRequest, type GoogleIdentity } from './GoogleOption';
import { TeamMember } from '../../types';
import {
  MINISTRY_ROLE_OPTIONS,
  VOCAL_RANGES,
  deriveInstrumentForRole,
  isVocalRoleTitle,
} from '../../utils/teamRoles';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

type FieldProps = React.InputHTMLAttributes<HTMLInputElement> & {
  id: string;
  label: string;
  icon: LucideIcon;
  hint?: React.ReactNode;
  action?: React.ReactNode;
};

function Field({ id, label, icon: Icon, hint, action, type = 'text', ...props }: FieldProps) {
  const [visible, setVisible] = useState(false);
  const secret = type === 'password';
  return (
    <div className="entry-field">
      <div className="entry-label">
        <label htmlFor={id}>{label}</label>
        {action}
      </div>
      <div className="entry-control">
        <Icon aria-hidden="true" />
        <input
          {...props}
          id={id}
          name={id}
          type={secret && visible ? 'text' : type}
          aria-describedby={hint ? id + '-hint' : undefined}
        />
        {secret && (
          <button
            type="button"
            aria-label={(visible ? 'Hide ' : 'Show ') + label.toLowerCase()}
            onClick={() => setVisible(!visible)}
          >
            {visible ? <EyeOff /> : <Eye />}
          </button>
        )}
      </div>
      {hint && (
        <div className="entry-hint" id={id + '-hint'}>
          {hint}
        </div>
      )}
    </div>
  );
}

function PasswordPair({
  password,
  confirm,
  setPassword,
  setConfirm,
}: {
  password: string;
  confirm: string;
  setPassword: (value: string) => void;
  setConfirm: (value: string) => void;
}) {
  const mismatch = !!confirm && password !== confirm;
  return (
    <>
      <Field
        id="new-password"
        icon={Lock}
        label="New password"
        type="password"
        autoComplete="new-password"
        required
        minLength={6}
        placeholder="At least 6 characters"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        hint={password && password.length < 6 ? 'Use at least 6 characters.' : undefined}
      />
      <Field
        id="confirm-password"
        icon={Lock}
        label="Confirm password"
        type="password"
        autoComplete="new-password"
        required
        minLength={6}
        placeholder="Repeat your password"
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
        aria-invalid={mismatch}
        hint={
          confirm && (
            <span role="status" className={mismatch ? 'entry-error' : 'entry-good'}>
              {mismatch ? 'Passwords don’t match.' : password.length >= 6 ? 'Passwords match' : ''}
            </span>
          )
        }
      />
    </>
  );
}

export const AuthGatewayView: React.FC = () => {
  const [google, setGoogle] = useState<GoogleIdentity>();
  const [googleBusy, setGoogleBusy] = useState(false);
  const {
    completeLogin,
    loginUser,
    registerUser,
    requestGmailResetCode,
    verifyGmailOtpOnly,
    verifyGmailResetCode,
  } = useWorship();

  const [viewMode, setViewMode] = useState<'login' | 'register' | 'reset'>('login');
  const [securityStep, setSecurityStep] = useState(false);

  // PWA Install state
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showInstallHelp, setShowInstallHelp] = useState(false);

  // Login form state
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginSuccess, setLoginSuccess] = useState<string | null>(null);

  // Email OTP Reset state (strict 3-step flow: Send → Verify Code → New Password)
  const [gmailIdentifier, setGmailIdentifier] = useState('');
  const [gmailChallengeToken, setGmailChallengeToken] = useState<string | null>(null);
  const [gmailResetToken, setGmailResetToken] = useState<string | null>(null);
  const [gmailVerifiedUsername, setGmailVerifiedUsername] = useState<string | null>(null);
  const [gmailOtpCode, setGmailOtpCode] = useState('');
  const [gmailNewPassword, setGmailNewPassword] = useState('');
  const [gmailConfirmPassword, setGmailConfirmPassword] = useState('');
  const [gmailBusy, setGmailBusy] = useState(false);
  const [gmailError, setGmailError] = useState<string | null>(null);

  // Register form state
  const [regFullName, setRegFullName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [regVocalRange, setRegVocalRange] = useState<TeamMember['vocal_range']>('Alto');
  const [regRoleTitle, setRegRoleTitle] = useState('Worship Team Vocalist');
  const [regInstrument, setRegInstrument] = useState('Vocals');
  const [regLoading, setRegLoading] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);
  const [regSuccess, setRegSuccess] = useState<string | null>(null);
  const [usernameStatus, setUsernameStatus] = useState<{
    checking: boolean;
    available?: boolean;
    message?: string;
  }>({ checking: false });

  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
    };
  }, []);

  // Ignore late responses if the member edits the username or leaves the form.
  useEffect(() => {
    if (viewMode !== 'register' || securityStep || regUsername.length < 3) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const res = await AuthService.checkUsernameAvailable(regUsername);
        if (active)
          setUsernameStatus({
            checking: false,
            available: res.available,
            message: res.available ? 'Username available' : res.error,
          });
      } catch {
        if (active) setUsernameStatus({ checking: false, message: 'We’ll check again when you register.' });
      }
    }, 350);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [regUsername, securityStep, viewMode, google]);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        await deferredPrompt.userChoice;
        setDeferredPrompt(null);
      } catch (err) {
        console.warn('PWA install error:', err);
        setShowInstallHelp(true);
      }
    } else {
      setShowInstallHelp(true);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginSuccess(null);
    setLoginLoading(true);

    try {
      const res = await loginUser(loginUsername, loginPassword);
      if (!res.success) {
        setLoginError(res.error || 'Login failed. Please check your username and password.');
      }
    } catch (err: any) {
      setLoginError(err.message || 'An unexpected error occurred during login.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleSendGmailCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setGmailError(null);
    setGmailBusy(true);
    try {
      const res = await requestGmailResetCode(gmailIdentifier);
      if (res.success && res.challengeToken) {
        setGmailChallengeToken(res.challengeToken);
        setGmailResetToken(null);
        setGmailVerifiedUsername(res.username || null);
        setGmailOtpCode('');
        setGmailNewPassword('');
        setGmailConfirmPassword('');
      } else {
        setGmailError(res.error || 'Could not send verification code to your email.');
      }
    } catch (err: any) {
      setGmailError(err.message || 'Failed to send verification code.');
    } finally {
      setGmailBusy(false);
    }
  };

  const handleVerifyGmailOtpOnly = async (e: React.FormEvent) => {
    e.preventDefault();
    setGmailError(null);
    if (!gmailChallengeToken) return;

    setGmailBusy(true);
    try {
      const res = await verifyGmailOtpOnly({
        challengeToken: gmailChallengeToken,
        otp: gmailOtpCode,
      });

      if (res.success && res.resetToken) {
        setGmailResetToken(res.resetToken);
        setGmailVerifiedUsername(res.username || gmailVerifiedUsername);
        setGmailChallengeToken(null);
        setGmailOtpCode('');
      } else {
        setGmailError(res.error || 'Invalid or expired 6-digit code.');
      }
    } catch (err: any) {
      setGmailError(err.message || 'Code verification failed.');
    } finally {
      setGmailBusy(false);
    }
  };

  const handleSaveGmailNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setGmailError(null);
    if (!gmailResetToken) return;

    if (gmailNewPassword !== gmailConfirmPassword) {
      setGmailError('Passwords do not match. Please ensure both fields are identical.');
      return;
    }

    setGmailBusy(true);
    try {
      const res = await verifyGmailResetCode({
        resetToken: gmailResetToken,
        newPassword: gmailNewPassword,
      });

      if (res.success) {
        const cleanUser = (res.username || gmailVerifiedUsername || gmailIdentifier)
          .trim()
          .toLowerCase()
          .replace(/^@/, '');
        if (!cleanUser.includes('@')) {
          setLoginUsername(cleanUser);
        }
        setLoginPassword('');
        setLoginError(null);
        setLoginSuccess(
          `Password verified via email and updated${res.username ? ` for @${res.username}` : ''}! Sign in below.`,
        );
        setGmailChallengeToken(null);
        setGmailResetToken(null);
        setGmailVerifiedUsername(null);
        setGmailOtpCode('');
        setGmailNewPassword('');
        setGmailConfirmPassword('');
        setViewMode('login');
      } else {
        setGmailError(res.error || 'Verification session expired. Please request a new code.');
      }
    } catch (err: any) {
      setGmailError(err.message || 'Could not update password.');
    } finally {
      setGmailBusy(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);
    setRegSuccess(null);
    if (!securityStep) {
      if (regFullName.trim().length < 2) return setRegError('Enter your full name.');
      if (usernameStatus.available === false) return;
      if (google) {
        setRegLoading(true);
        try {
          const result = await googleRequest('register', {
            credential: google.credential,
            username: regUsername,
            profile: {
              name: regFullName,
              role_title: regRoleTitle,
              instrument: regInstrument,
              vocal_range: regVocalRange,
            },
          });
          if (result.user) completeLogin(result.user);
          else setRegError('Please select your Google account again.');
        } catch (err) {
          setRegError(err instanceof Error ? err.message : 'Please try again.');
        } finally {
          setRegLoading(false);
        }
        return;
      }
      setSecurityStep(true);
      return;
    }
    if (regEmail.trim() && !AuthService.isRealRecoveryEmail(regEmail)) {
      setRegError('Enter a valid recovery email or leave it blank.');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setRegError('Passwords do not match. Please verify that both passwords are identical.');
      return;
    }

    setRegLoading(true);
    try {
      const res = await registerUser({
        username: regUsername,
        fullName: regFullName,
        password: regPassword,
        email: regEmail,
        roleTitle: regRoleTitle,
        vocalRange: regVocalRange,
        instrument: regInstrument,
      });

      if (res.success) {
        setRegSuccess('Account created. Signing you in…');
      } else {
        setRegError(res.error || 'Failed to create account.');
      }
    } catch (err: any) {
      setRegError(err.message || 'Registration failed.');
    } finally {
      setRegLoading(false);
    }
  };

  const registering = viewMode === 'register';
  const resetting = viewMode === 'reset';
  const busy = loginLoading || regLoading || gmailBusy || googleBusy;
  const error = resetting ? gmailError : registering ? regError : loginError;
  const success = resetting ? null : registering ? regSuccess : loginSuccess;
  const step = resetting ? (gmailResetToken ? 2 : gmailChallengeToken ? 1 : 0) : securityStep ? 1 : 0;
  const steps = resetting ? ['Account', 'Email code', 'Password'] : ['Profile', 'Security'];
  const heading = resetting
    ? ['Reset password', 'Check your email', 'Set a new password'][step]
    : registering
      ? securityStep
        ? 'Secure your account'
        : 'Join the team'
      : 'Welcome back';
  const description = resetting
    ? [
        'Enter your username or verified recovery email.',
        'Enter the six-digit code from your recovery email. It expires in 10 minutes.',
        'Choose a new password for your worship account.',
      ][step]
    : registering
      ? securityStep
        ? 'Finish setting up your account for @' + regUsername + '.'
        : 'Start with your name and ministry role.'
      : 'Your songs, lineups and rehearsals in one place.';
  const submitLabel = resetting
    ? ['Send code', 'Verify code', 'Save password'][step]
    : registering
      ? securityStep
        ? 'Create account'
        : 'Continue'
      : 'Sign in';

  const changeMode = (mode: typeof viewMode) => {
    if (busy || mode === viewMode) return;
    if (google) {
      setGoogle(undefined);
      setRegFullName('');
      setRegUsername('');
      setUsernameStatus({ checking: false });
    }
    setLoginError(null);
    setLoginSuccess(null);
    setRegError(null);
    setRegSuccess(null);
    setGmailError(null);
    setGmailChallengeToken(null);
    setGmailResetToken(null);
    setGmailVerifiedUsername(null);
    setGmailOtpCode('');
    setGmailNewPassword('');
    setGmailConfirmPassword('');
    setLoginPassword('');
    setRegPassword('');
    setRegConfirmPassword('');
    setSecurityStep(false);
    if (mode === 'reset') setGmailIdentifier(loginUsername);
    setViewMode(mode);
  };

  const page = google ? 'google' : viewMode + step;
  const title = React.useRef<HTMLHeadingElement>(null);
  const installDialog = React.useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (showInstallHelp) installDialog.current?.showModal();
  }, [showInstallHelp]);
  const previousPage = React.useRef(page);
  useEffect(() => {
    if (previousPage.current === page) return;
    previousPage.current = page;
    title.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [page]);

  return (
    <main className="gateway">
      <div className="entry-shell">
        <aside className="entry-art" aria-label="Beholding Jesus Worship Team">
          <div className="entry-brand">
            <img src="/images/worship_team_profile.png" alt="" width="50" height="50" />
            <div>
              Beholding Jesus<span>Worship Team</span>
            </div>
          </div>
          <div className="entry-motto">
            <div className="entry-wave" aria-hidden="true">
              {[5, 10, 17, 9, 24, 34, 20, 13, 26, 17, 9, 14, 7, 4].map((height, i) => (
                <span key={i} style={{ height }} />
              ))}
            </div>
            Worship together.
            <br />
            <em>Anywhere, anytime.</em>
          </div>
        </aside>

        <section className="entry-body" aria-labelledby="entry-heading">
          {resetting ? (
            <button
              className="entry-link entry-back"
              type="button"
              disabled={busy}
              onClick={() => changeMode('login')}
            >
              <ArrowLeft />
              Back to sign in
            </button>
          ) : (
            <div className="entry-switch" role="group" aria-label="Account options">
              <button
                type="button"
                aria-pressed={!registering}
                disabled={busy}
                onClick={() => changeMode('login')}
              >
                Sign in
              </button>
              <button
                type="button"
                aria-pressed={registering}
                disabled={busy}
                onClick={() => changeMode('register')}
              >
                Register
              </button>
            </div>
          )}

          <div className="entry-intro">
            <h1 ref={title} tabIndex={-1} id="entry-heading">
              {heading}
            </h1>
            <p>
              {google
                ? 'New members can use this email for recovery. Already a member? Cancel, sign in with your username, then connect Google in Profile.'
                : description}
            </p>
          </div>
          {google ? (
            <div className="google-identity">
              {google.picture && (
                <img src={google.picture} alt="" width="36" height="36" referrerPolicy="no-referrer" />
              )}
              <span>{google.email}</span>
              <button type="button" disabled={busy} onClick={() => changeMode('login')}>
                Cancel
              </button>
            </div>
          ) : (
            !resetting &&
            !securityStep && (
              <GoogleOption
                registering={registering}
                onLogin={completeLogin}
                disabled={busy}
                onBusy={setGoogleBusy}
                onPending={(identity) => {
                  const username = identity.email
                    .split('@')[0]
                    .replace(/[^a-z0-9_.]/g, '')
                    .slice(0, 25);
                  setGoogle(identity);
                  setViewMode('register');
                  setRegError(null);
                  setRegFullName(identity.name);
                  setRegUsername(username);
                  setUsernameStatus({ checking: username.length >= 3 });
                  setLoginPassword('');
                  setRegPassword('');
                  setRegConfirmPassword('');
                }}
              />
            )
          )}
          {!google && (resetting || registering) && (
            <ol className="entry-progress" aria-label={resetting ? "Password reset steps" : "Registration steps"}>
              {steps.map((label, i) => (
                <li key={label} aria-current={i === step ? 'step' : undefined} data-complete={i < step}>
                  {i < step ? <CheckCircle2 /> : <span>{i + 1}</span>}
                  {label}
                </li>
              ))}
            </ol>
          )}

          <form
            key={page}
            className="entry-form"
            aria-busy={busy}
            onSubmit={
              registering
                ? handleRegisterSubmit
                : resetting
                  ? gmailResetToken
                    ? handleSaveGmailNewPassword
                    : gmailChallengeToken
                      ? handleVerifyGmailOtpOnly
                      : handleSendGmailCode
                  : handleLoginSubmit
            }
          >
            <fieldset disabled={busy}>
              {viewMode === 'login' && (
                <>
                  <Field
                    id="username"
                    icon={AtSign}
                    label="Username"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                    placeholder="Enter your username"
                    value={loginUsername}
                    onChange={(e) => setLoginUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))}
                  />
                  <Field
                    id="password"
                    icon={Lock}
                    type="password"
                    required
                    autoComplete="current-password"
                    label="Password"
                    action={
                      <button type="button" className="entry-link" onClick={() => changeMode('reset')}>
                        Forgot password?
                      </button>
                    }
                    placeholder="Enter your password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                  />
                </>
              )}
              {registering && !securityStep && (
                <>
                  <Field
                    id="full-name"
                    label="Full name"
                    icon={User}
                    autoComplete="name"
                    placeholder="First and last name"
                    value={regFullName}
                    onChange={(e) => setRegFullName(e.target.value)}
                    required
                    minLength={2}
                  />
                  <Field
                    id="register-username"
                    label="Username"
                    icon={AtSign}
                    required
                    minLength={3}
                    maxLength={25}
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="Choose a username"
                    value={regUsername}
                    onChange={(e) => {
                      const username = e.target.value.toLowerCase().replace(/[^a-z0-9_.]/g, '');
                      if (username !== regUsername) {
                        setRegUsername(username);
                        setUsernameStatus({ checking: username.length >= 3 });
                      }
                    }}
                    aria-invalid={usernameStatus.available === false}
                    hint={
                      <span
                        role="status"
                        className={
                          usernameStatus.available === true
                            ? 'entry-good'
                            : usernameStatus.available === false
                              ? 'entry-error'
                              : ''
                        }
                      >
                        {usernameStatus.checking
                          ? 'Checking username…'
                          : usernameStatus.message || (usernameStatus.available === false ? 'Choose a different username.' : '3–25 letters, numbers, periods or underscores.')}
                      </span>
                    }
                  />
                  <div className="entry-roles">
                    <div className="entry-field">
                      <label htmlFor="ministry-role">Ministry role</label>
                      <div className="entry-control">
                        <select
                          id="ministry-role"
                          value={regRoleTitle}
                          onChange={(e) => {
                            const role = e.target.value;
                            setRegRoleTitle(role);
                            setRegInstrument(deriveInstrumentForRole(role));
                            if (!isVocalRoleTitle(role)) setRegVocalRange('Instrumentalist');
                            else if (regVocalRange === 'Instrumentalist') setRegVocalRange('Soprano');
                          }}
                        >
                          {MINISTRY_ROLE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        <ChevronDown />
                      </div>
                    </div>
                    {isVocalRoleTitle(regRoleTitle) && (
                      <div className="entry-field">
                        <label htmlFor="vocal-range">Vocal range</label>
                        <div className="entry-control">
                          <select
                            id="vocal-range"
                            value={regVocalRange}
                            onChange={(e) => setRegVocalRange(e.target.value as TeamMember['vocal_range'])}
                          >
                            {VOCAL_RANGES.map((range) => (
                              <option key={range}>{range}</option>
                            ))}
                          </select>
                          <ChevronDown />
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}
              {registering && securityStep && (
                <>
                  <input type="hidden" autoComplete="username" name="username" value={regUsername} />
                  <Field
                    id="recovery-email"
                    label="Recovery email"
                    action={<span>Optional</span>}
                    icon={Mail}
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    hint="Verify this email after signup so you can reset your password."
                  />
                  <PasswordPair
                    password={regPassword}
                    confirm={regConfirmPassword}
                    setPassword={setRegPassword}
                    setConfirm={setRegConfirmPassword}
                  />
                </>
              )}
              {resetting && !gmailChallengeToken && !gmailResetToken && (
                <Field
                  id="recovery-account"
                  label="Username or recovery email"
                  icon={Mail}
                  autoComplete="username"
                  autoCapitalize="none"
                  required
                  value={gmailIdentifier}
                  placeholder="Username or email"
                  onChange={(e) => setGmailIdentifier(e.target.value.trim())}
                />
              )}
              {resetting && gmailChallengeToken && (
                <>
                  <Field
                    id="email-code"
                    label="Verification code"
                    icon={KeyRound}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required
                    pattern="[0-9]{6}"
                    maxLength={6}
                    placeholder="000000"
                    value={gmailOtpCode}
                    onChange={(e) => setGmailOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    hint="Check your spam folder if the email hasn’t arrived."
                  />
                  <button
                    type="button"
                    className="entry-link"
                    onClick={() => {
                      setGmailChallengeToken(null);
                      setGmailOtpCode('');
                      setGmailError(null);
                    }}
                  >
                    Change account or request a new code
                  </button>
                </>
              )}
              {resetting && gmailResetToken && (
                <PasswordPair
                  password={gmailNewPassword}
                  confirm={gmailConfirmPassword}
                  setPassword={setGmailNewPassword}
                  setConfirm={setGmailConfirmPassword}
                />
              )}
              {error && (
                <p className="entry-feedback entry-error" role="alert">
                  <AlertCircle />
                  {error}
                </p>
              )}
              {success && (
                <p className="entry-feedback entry-good" role="status">
                  <CheckCircle2 />
                  {success}
                </p>
              )}
              <div className="entry-actions">
                {registering && securityStep && (
                  <button
                    type="button"
                    className="entry-previous"
                    onClick={() => {
                      setSecurityStep(false);
                      setRegError(null);
                    }}
                  >
                    <ArrowLeft />
                    Back
                  </button>
                )}
                <button
                  type="submit"
                  className="entry-submit"
                  disabled={
                    busy ||
                    (registering &&
                      !securityStep &&
                      (usernameStatus.checking || usernameStatus.available === false))
                  }
                >
                  {busy ? (
                    <>
                      <LoaderCircle className="animate-spin" />
                      Please wait…
                    </>
                  ) : (
                    <>
                      {google ? 'Complete registration' : submitLabel}
                      <ArrowRight />
                    </>
                  )}
                </button>
              </div>
            </fieldset>
          </form>
          {resetting && step === 0 && (
            <p className="entry-note">No verified email? Contact a worship team admin for help.</p>
          )}
          {!resetting && (
            <button type="button" className="entry-install" onClick={handleInstallClick}>
              <Download />
              Install app
            </button>
          )}
        </section>
        {/* Install Help Bottom Sheet Modal */}
        {showInstallHelp && (
          <dialog
            ref={installDialog}
            className="entry-install-dialog"
            aria-label="Install Worship Team App"
            onClose={() => setShowInstallHelp(false)}
            onClick={() => installDialog.current?.close()}
          >
            <div
              className="bg-[#211C17] rounded-3xl max-w-sm w-full p-5 shadow-2xl border border-[#393027] animate-slide-up text-[#FFF5E6]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 border-b border-[#393027]">
                <div className="flex items-center gap-2">
                  <Download className="w-5 h-5 text-[#E5AF45]" />
                  <h3 className="text-sm font-bold text-[#FFF5E6]">Install Worship Team App</h3>
                </div>
                <button
                  onClick={() => installDialog.current?.close()}
                  aria-label="Close install help"
                  className="p-1 rounded-full text-[#B8ADA0] hover:text-[#FFF5E6] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="py-4 space-y-3 text-xs text-[#B8ADA0]">
                <div className="p-3 rounded-2xl bg-[#181510] border border-[#393027]">
                  <p className="font-bold text-[#FFF5E6] mb-1 flex items-center gap-1.5">
                    <span>📱 iPhone / iPad (Safari)</span>
                  </p>
                  <p className="leading-relaxed">
                    1. Tap the <strong>Share</strong> button (square with arrow up at the bottom).
                    <br />
                    2. Scroll down and tap <strong>"Add to Home Screen"</strong>.<br />
                    3. Tap <strong>"Add"</strong> in the top right.
                  </p>
                </div>

                <div className="p-3 rounded-2xl bg-[#181510] border border-[#393027]">
                  <p className="font-bold text-[#FFF5E6] mb-1 flex items-center gap-1.5">
                    <span>🤖 Android / Chrome / PC</span>
                  </p>
                  <p className="leading-relaxed">
                    Tap the <strong>Menu (⋮)</strong> in your browser and select{' '}
                    <strong>"Install app"</strong> or <strong>"Add to Home screen"</strong>.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => installDialog.current?.close()}
                className="w-full py-2.5 rounded-2xl bg-[#E5AF45] hover:bg-[#FFC85C] text-[#100E0B] text-xs font-bold transition-colors cursor-pointer shadow-sm"
              >
                Got It
              </button>
            </div>
          </dialog>
        )}
      </div>
    </main>
  );
};
