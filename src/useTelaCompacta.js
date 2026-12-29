import { useEffect, useState } from 'react'

// Mesma quebra usada pela interface da demonstração; acompanha a rotação da tela.
export function useTelaCompacta() {
  const [compacta, setCompacta] = useState(() => window.matchMedia('(max-width: 600px)').matches)
  useEffect(() => {
    const media = window.matchMedia('(max-width: 600px)')
    const atualizar = () => setCompacta(media.matches)
    media.addEventListener('change', atualizar)
    atualizar()
    return () => media.removeEventListener('change', atualizar)
  }, [])
  return compacta
}
