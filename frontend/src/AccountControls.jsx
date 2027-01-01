import React, { useEffect, useRef, useState } from "react";
import { Icon } from "./icons.jsx";

export function ThemeToggle({ theme, toggleTheme }) {
  const dark = theme === "dark";
  return <button className="theme-toggle" type="button" aria-label="Dark mode" aria-pressed={dark} title={dark ? "Switch to light mode" : "Switch to dark mode"} onClick={toggleTheme}><Icon name={dark ? "sun" : "moon"} size={17} /><span>Dark mode</span></button>;
}

export function accountInitials(email) {
  const name = email.split("@")[0];
  const parts = name.split(/[._+\-\s]+/).filter(Boolean);
  return (parts.length > 1 ? parts.slice(0,2).map(part=>part[0]).join("") : name.slice(0,2)).toUpperCase() || "TT";
}

export function AccountMenu({ user, onSignOut, onSecurity }) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const container = useRef(null);
  const trigger = useRef(null);
  useEffect(() => {
    if (!open) return;
    function outside(event) { if (!container.current?.contains(event.target)) setOpen(false); }
    function key(event) { if (event.key === "Escape") { setOpen(false); trigger.current?.focus(); } }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", key); };
  }, [open]);
  async function signOut() {
    setPending(true);
    setError("");
    try { await onSignOut(); }
    catch (error) { setError(error.message || "Couldn't sign out. Try again."); setPending(false); }
  }
  return <div className="account-menu" ref={container}>
    <button ref={trigger} className="avatar" type="button" aria-label="Account menu" aria-expanded={open} aria-controls="account-popover" onClick={()=>setOpen(value=>!value)}>{accountInitials(user.email)}</button>
    {open && <div id="account-popover" className="account-popover" role="group" aria-label="Account options">
      <div className="account-identity"><strong>Signed in as</strong><span>{user.email}</span></div>
      <button className="secondary" type="button" disabled={pending} onClick={()=>{setOpen(false); onSecurity();}}>Security settings</button>
      <button className="secondary" type="button" onClick={signOut} disabled={pending}>{pending ? "Signing out…" : "Sign out"}</button>
      {error && <p role="alert" className="form-error">{error}</p>}
    </div>}
  </div>;
}
