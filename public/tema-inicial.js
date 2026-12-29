// Aplica o tema antes da hidratação, sem script inline (compatível com a CSP).
try {
  const tema = localStorage.getItem('pronto-tema')
  document.documentElement.dataset.theme = tema === 'light' || tema === 'dark'
    ? tema : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
} catch { /* O CSS mantém a preferência do sistema. */ }
