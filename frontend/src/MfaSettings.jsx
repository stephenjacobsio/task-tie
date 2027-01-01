import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { api } from "./api.js";
import { Modal } from "./components.jsx";

const formattedRecoveryCode = code => code.match(/.{1,8}/g).join("-");

export function MfaSettings({ onClose }) {
  const [status, setStatus] = useState(null);
  const [step, setStep] = useState("status");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [setup, setSetup] = useState(null);
  const [qr, setQr] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api.mfaStatus().then(result => { if (active) setStatus(result); })
      .catch(error => { if (active) setError(error.message || "Couldn't load security settings."); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    let active = true;
    if (setup) QRCode.toDataURL(setup.uri, {width: 228, margin: 2, errorCorrectionLevel:"M"})
      .then(image => { if (active) setQr(image); }).catch(() => {});
    return () => { active = false; };
  }, [setup]);

  function reset() {
    setPassword(""); setCode(""); setSetup(null); setQr(""); setRecoveryCodes([]); setError(""); setStep("status");
  }
  function close() {
    // Do not let accidental Escape or backdrop clicks dismiss one-time recovery codes.
    if (pending || step === "recovery") return;
    reset(); onClose();
  }
  async function submit(event) {
    event.preventDefault();
    setPending(true); setError("");
    try {
      if (step === "setup") {
        const enrollment = await api.mfaSetup({password});
        setSetup(enrollment); setStep("confirm");
      } else if (step === "confirm") {
        const result = await api.mfaEnable({password, enrollment: setup.enrollment, code});
        setPassword(""); setCode(""); setSetup(null); setQr("");
        setRecoveryCodes(result.recoveryCodes);
        setStatus({enabled:true, available:true, recoveryCodesRemaining:result.recoveryCodes.length});
        setStep("recovery");
      } else if (step === "disable") {
        await api.mfaDisable({password, code});
        setStatus(previous => ({...previous, enabled:false, recoveryCodesRemaining:0}));
        reset();
      }
    } catch (error) { setError(error.message || "Unable to update security settings."); }
    finally { setPending(false); }
  }

  function downloadCodes() {
    const data = new Blob(["Task Tie recovery codes\nEach code can only be used once. Keep these private.\n\n",
      recoveryCodes.map(formattedRecoveryCode).join("\n"), "\n"], {type:"text/plain"});
    const url = URL.createObjectURL(data);
    const link = document.createElement("a");
    link.href = url; link.download = "task-tie-recovery-codes.txt"; link.click();
    setTimeout(()=>URL.revokeObjectURL(url), 1000);
  }

  return <Modal title="Account security" onClose={close} canClose={!pending && step !== "recovery"}>
    {step === "status" ? <>
      <p className="dialog-copy">Two-factor authentication adds a second step to your password using an authenticator app.</p>
      {status && <>
        <div className="mfa-status"><strong>Two-factor authentication</strong><span className={status.enabled?"mfa-enabled":"mfa-disabled"}>{status.enabled?"Enabled":"Disabled"}</span></div>
        {status.enabled
          ? <><p className="dialog-copy">{status.recoveryCodesRemaining} unused recovery {status.recoveryCodesRemaining === 1 ? "code" : "codes"} remaining.</p>
             <button className="secondary" type="button" onClick={()=>setStep("disable")}>Turn off two-factor authentication</button></>
          : status.available
            ? <button className="primary" type="button" onClick={()=>setStep("setup")}>Set up two-factor authentication</button>
            : <p className="dialog-copy">Setup is unavailable until the administrator configures persistent encryption.</p>}
      </>}
      {!status && !error && <p role="status">Loading security settings…</p>}
    </> : step === "recovery" ? <>
      <p className="dialog-copy"><strong>Two-factor authentication is now enabled.</strong> Other signed-in sessions have been signed out.</p>
      <p className="dialog-copy">Save these ten recovery codes somewhere private. Each works once if you lose access to your authenticator. These codes won't be shown again.</p>
      <ul className="mfa-recovery-list" aria-label="Recovery codes">{recoveryCodes.map(value=><li key={value}><code>{formattedRecoveryCode(value)}</code></li>)}</ul>
      <div className="dialog-footer"><button className="secondary" type="button" onClick={downloadCodes}>Download codes</button><button className="primary" type="button" onClick={()=>{reset();onClose();}}>I've saved my codes</button></div>
    </> : <form onSubmit={submit}>
      {step === "setup" && <p className="dialog-copy">Confirm your password to set up an authenticator app.</p>}
      {step === "confirm" && <>
        <p className="dialog-copy">Scan this QR code with your authenticator app, or add the setup key manually. Then enter the six-digit code it generates.</p>
        {qr && <img className="mfa-qr" src={qr} alt="Authenticator setup QR code"/>}
        <label htmlFor="mfa-secret">Manual setup key</label>
        <input id="mfa-secret" readOnly value={setup.secret} className="mfa-secret" onFocus={event=>event.target.select()}/>
      </>}
      {step === "disable" && <p className="dialog-copy">Confirm your password and a new authenticator or unused recovery code. Other sessions and all remaining recovery codes will be revoked.</p>}
      {step !== "confirm" && <><label htmlFor="mfa-password">Current password</label>
        <input id="mfa-password" type="password" autoComplete="current-password" required value={password} onChange={event=>setPassword(event.target.value)} maxLength={128}/></>}
      {step !== "setup" && <><label htmlFor="mfa-code">{step === "confirm"?"Authenticator code":"Verification code"}</label>
        <input id="mfa-code" type="text" autoComplete="one-time-code" inputMode={step === "confirm"?"numeric":"text"} required maxLength={step === "confirm"?6:64} value={code} onChange={event=>setCode(event.target.value)}/></>}
      <div className="dialog-footer"><button className="secondary" type="button" onClick={reset} disabled={pending}>Back</button><button className="primary" disabled={pending} type="submit">{pending?"Please wait…":step === "setup"?"Continue":step === "confirm"?"Enable two-factor authentication":"Disable two-factor authentication"}</button></div>
    </form>}
    {error && <p role="alert" className="form-error">{error}</p>}
  </Modal>;
}
