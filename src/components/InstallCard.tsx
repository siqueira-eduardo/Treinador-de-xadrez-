// Convite para instalar o app no celular, com o passo a passo do iPhone e do Android.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from './Icon'
import { useInstall } from '../lib/install'
import { useSync } from '../lib/sync'

const KEY = 'treinador-instalar-dispensado'

export function InstallCard({ dismissible = true }: { dismissible?: boolean }) {
  const inst = useInstall()
  const sync = useSync()
  // no iPhone, o app da tela inicial não enxerga os dados do Safari: a conta leva o progresso junto
  const needsAccount = inst.kind === 'ios' && sync.ready && !sync.userId
  const [hidden, setHidden] = useState(() => dismissible && localStorage.getItem(KEY) === '1')
  const touch = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches
  if (inst.installed || hidden || (inst.kind === 'other' && !touch && !inst.canPrompt)) return null
  return (
    <section className="card cloud-hint install-card">
      <span className="cloud-icon">
        <Icon name="instalar" size={28} />
      </span>
      <div className="cloud-text">
        <strong>Instale o app no celular</strong>
        <span className="muted small">
          Abre em tela cheia, sem a barra do navegador (o tabuleiro e os botões cabem melhor), e funciona sem internet.
        </span>
        {inst.canPrompt ? null : inst.kind === 'ios' ? (
          <span className="install-steps">
            No <strong>Safari</strong>, toque em <Icon name="compartilhar" size={18} /> <strong>Compartilhar</strong> e depois em{' '}
            <strong>Adicionar à Tela de Início</strong>.
            {needsAccount && (
              <>
                {' '}
                <strong>Antes, crie uma conta</strong>: no iPhone o app instalado não vê o progresso salvo no Safari, e a conta leva tudo junto.
              </>
            )}
          </span>
        ) : (
          <span className="install-steps">
            No <strong>Chrome</strong>, toque no menu <strong>⋮</strong> e em <strong>Instalar app</strong> (ou <strong>Adicionar à tela inicial</strong>).
          </span>
        )}
      </div>
      <div className="actions">
        {needsAccount && (
          <Link className="btn primary" to="/conta?modo=criar">
            Criar conta
          </Link>
        )}
        {inst.canPrompt && (
          <button className="btn primary" onClick={() => void inst.prompt()}>
            Instalar app
          </button>
        )}
        {dismissible && (
          <button
            className="link-btn"
            onClick={() => {
              localStorage.setItem(KEY, '1')
              setHidden(true)
            }}
          >
            Agora não
          </button>
        )}
      </div>
    </section>
  )
}
