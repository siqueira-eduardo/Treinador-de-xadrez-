// Tela da conta: entrar / criar conta (sem login) ou gerenciar a conta (com login).
import { useNavigate, useSearchParams } from 'react-router-dom'
import { AccountManage } from '../components/Account'
import { AuthScreen } from '../components/AuthScreen'
import { useSync } from '../lib/sync'
import { useTopOnMount } from '../lib/ui'
import { BackButton } from '../components/BackButton'

export default function Conta() {
  useTopOnMount()
  const sync = useSync()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const back = () => (window.history.length > 1 ? navigate(-1) : navigate('/'))

  if (!sync.ready) return <div className="page page-loading" aria-busy="true" />
  if (!sync.userId) return <AuthScreen initial={params.get('modo') === 'criar' ? 'signup' : 'login'} onBack={back} />
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <BackButton label="Voltar" onClick={back} />
          <h1>Sua conta</h1>
        </div>
      </header>
      <AccountManage />
    </div>
  )
}
