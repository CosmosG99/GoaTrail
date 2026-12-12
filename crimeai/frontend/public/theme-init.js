// Apply the saved theme before first paint. The portal defaults to light.
try {
  const dark = localStorage.getItem('crimeai-theme') === 'dark'
  document.documentElement.classList.toggle('dark', dark)
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
} catch (e) { /* storage unavailable: keep the default */ }
