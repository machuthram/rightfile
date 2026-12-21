// In RightFile's own desktop and Android apps (Tauri), links to other sites open in the system browser,
// which also downloads files: the app window has no address bar or downloads list.
const tauri = globalThis.__TAURI__;
if (tauri) addEventListener('click', e => {
  const a = e.target.closest?.('a[href]');
  if (!a || a.origin === location.origin) return; // the app's own pages (tauri:// pages both say "null")
  e.preventDefault();
  tauri.opener.openUrl(a.href);
});
