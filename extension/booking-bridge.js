// The localhost page installs its message listener before this script runs.
(async () => {
  if (location.origin !== "http://127.0.0.1:8765" || location.pathname !== "/") return;
  const token = location.hash.match(/^#booking=([0-9a-f-]{36})$/i)?.[1];
  if (!token) return;
  let capture = null;
  try {
    capture = await chrome.runtime.sendMessage({action: "take-booking", token});
  } catch {
    // The planner explains how to retry when the handoff is unavailable.
  }
  window.postMessage({action: "holiday-planner-booking", token, capture}, location.origin);
})();
