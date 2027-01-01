import React, { useState } from "react";
import { Icon } from "./icons.jsx";
import { ThemeToggle } from "./AccountControls.jsx";

export function AuthScreen({ theme, toggleTheme, session }) {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [visible, setVisible] = useState(false);
  const [factorRequired, setFactorRequired] = useState(false);
  const [factorCode, setFactorCode] = useState("");
  const register = mode === "register";

  function changeMode(next) {
    setMode(next); setPassword(""); setConfirmation(""); setError(""); setVisible(false); setFactorRequired(false); setFactorCode("");
  }
  async function submit(event) {
    event.preventDefault();
    setError("");
    if (register && password !== confirmation) { setError("Passwords do not match."); return; }
    setPending(true);
    try {
      if (factorRequired) {
        await session.verifyFactor(factorCode);
        setFactorCode("");
      } else {
        const result = await session.authenticate(mode, email, password);
        if (result.requiresTwoFactor) setFactorRequired(true);
        setPassword(""); setConfirmation(""); setVisible(false);
      }
    }
    catch (error) {
      if (error.code === "mfa_expired") { setFactorRequired(false); setFactorCode(""); }
      setError(error.message || "Unable to continue. Please try again.");
    }
    finally { setPending(false); }
  }

  async function backToPassword() {
    setPending(true);
    try { await session.cancelFactor(); }
    catch (error) { setError(error.message || "Couldn't cancel sign-in. Try again."); return; }
    finally { setPending(false); }
    setFactorRequired(false); setFactorCode(""); setError(""); setPassword("");
  }

  return <main className="auth-page">
    <header className="auth-header">
      <div className="brand"><span className="brand-mark"><Icon name="logo" size={25}/></span><div><strong>TaskTie</strong><small>Make room for what matters.</small></div></div>
      <ThemeToggle theme={theme} toggleTheme={toggleTheme}/>
    </header>
    <section className="auth-card" aria-labelledby="auth-title">
      <div className="auth-icon"><Icon name="logo" size={30}/></div>
      <p className="eyebrow">YOUR PERSONAL WORKSPACE</p>
      <h1 id="auth-title">{factorRequired ? "Verify your sign-in" : register ? "Create your account" : "Welcome back"}</h1>
      <p className="auth-description">{factorRequired ? "Enter your authenticator app code or a single-use recovery code." : register ? "Start organizing your tasks in your own, private workspace." : "Sign in to keep your tasks and projects organized."}</p>
      {session.publicDemo && <p className="auth-description">Public portfolio demo. Use a unique test password and sample information only. Accounts and tasks may be reset; there is no email verification or password recovery.</p>}
      {session.loading ? <p className="loading" role="status">Checking your session…</p> : session.error ? <div role="alert" className="connection-error"><p>{session.error}</p><button type="button" className="secondary" onClick={session.refresh}>Retry connection</button></div> :
      <form className="auth-form" onSubmit={submit}>
        {factorRequired ? <>
          <label htmlFor="auth-factor">Verification code</label>
          <input id="auth-factor" type="text" autoComplete="one-time-code" autoCapitalize="none" spellCheck={false} required maxLength={64} value={factorCode} onChange={e=>setFactorCode(e.target.value)} autoFocus/>
        </> : <>
        <label htmlFor="auth-email">Email address</label>
        <input id="auth-email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/>
        <label htmlFor="auth-password">Password</label>
        <div className="password-field"><input id="auth-password" type={visible ? "text" : "password"} autoComplete={register ? "new-password" : "current-password"} required minLength={register ? 12 : undefined} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)} placeholder={register ? "At least 12 characters" : "Enter your password"}/><button type="button" className="text-button" aria-pressed={visible} onClick={()=>setVisible(value=>!value)}>{visible ? "Hide" : "Show"}</button></div>
        {register && <><label htmlFor="auth-confirm">Confirm password</label><input id="auth-confirm" type="password" autoComplete="new-password" required minLength={12} maxLength={128} value={confirmation} onChange={e=>setConfirmation(e.target.value)} placeholder="Re-enter your password"/></>}
        </>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="primary auth-submit" type="submit" disabled={pending}>{pending ? "Please wait…" : factorRequired ? "Verify code" : register ? "Create account" : "Sign in"}</button>
      </form>}
      {factorRequired ? <div className="auth-switch"><button className="text-button" type="button" onClick={backToPassword} disabled={pending}>Back to sign in</button></div> : <div className="auth-switch">{register ? "Already have an account?" : "New to TaskTie?"} <button type="button" className="text-button" onClick={()=>changeMode(register ? "login" : "register")} disabled={pending}>{register ? "Sign in" : "Create an account"}</button></div>}
    </section>
    <footer className="auth-footer">A little more clarity, one task at a time.</footer>
  </main>;
}
