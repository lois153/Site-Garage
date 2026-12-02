
import { useEffect, useState } from 'react'
import Car3D from './components/Car3D'
import { supabase } from './lib/supabase'
import './App.css'

function App() {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [carregando, setCarregando] = useState(true)

  const [modo, setModo] = useState('login')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [enviando, setEnviando] = useState(false)

  const [cor, setCor] = useState('#d71920')
  const [acabamento, setAcabamento] = useState('brilhante')
  const [tamanhoAro, setTamanhoAro] = useState(1)
  const [perfilPneu, setPerfilPneu] = useState(1)
  const [rebaixamento, setRebaixamento] = useState(0)

  useEffect(() => {
    let ativo = true

    async function carregarPerfil(userId) {
      const { data, error } = await supabase
        .from('profiles')
        .select('username, role, avatar_url')
        .eq('id', userId)
        .single()

      if (ativo) {
        if (error) {
          console.error('Erro ao carregar perfil:', error)
          setProfile(null)
        } else {
          setProfile(data)
        }
        setCarregando(false)
      }
    }

    supabase.auth.getSession().then(({ data, error }) => {
      if (!ativo) return

      if (error) {
        console.error(error)
        setCarregando(false)
        return
      }

      setSession(data.session)

      if (data.session) {
        carregarPerfil(data.session.user.id)
      } else {
        setCarregando(false)
      }
    })

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((_event, novaSession) => {
      if (!ativo) return

      setSession(novaSession)

      if (novaSession) {
        setCarregando(true)
        setTimeout(() => {
          if (ativo) carregarPerfil(novaSession.user.id)
        }, 0)
      } else {
        setProfile(null)
        setCarregando(false)
      }
    })

    return () => {
      ativo = false
      subscription.unsubscribe()
    }
  }, [])

  async function entrar(event) {
    event.preventDefault()
    setMensagem('')
    setEnviando(true)

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password: senha
    })

    if (error) {
      setMensagem('E-mail ou senha incorretos.')
    }

    setEnviando(false)
  }

  async function cadastrar(event) {
    event.preventDefault()
    setMensagem('')

    if (username.trim().length < 3) {
      setMensagem('O nome precisa ter pelo menos 3 caracteres.')
      return
    }

    if (senha.length < 6) {
      setMensagem('A senha precisa ter pelo menos 6 caracteres.')
      return
    }

    setEnviando(true)

    const { data, error } = await supabase.auth.signUp({
      email,
      password: senha,
      options: {
        data: {
          username: username.trim()
        }
      }
    })

    if (error) {
      setMensagem(error.message)
    } else if (!data.session) {
      setMensagem(
        'Cadastro criado! Confira seu e-mail para confirmar a conta e depois faça login.'
      )
      setModo('login')
    } else {
      setMensagem('Conta criada com sucesso!')
    }

    setEnviando(false)
  }

  async function sair() {
    await supabase.auth.signOut()
    setEmail('')
    setSenha('')
    setMensagem('')
  }

  const cores = [
    '#d71920',
    '#eeeeee',
    '#111111',
    '#164b91',
    '#e6b323',
    '#777777'
  ]

  const aros = [
    { nome: '13 polegadas', valor: 1 },
    { nome: '14 polegadas', valor: 1.12 },
    { nome: '15 polegadas', valor: 1.24 },
    { nome: '16 polegadas', valor: 1.36 }
  ]

  if (carregando) {
    return (
      <main className="auth-screen">
        <div className="auth-card">
          <h1>CAR<span>TUNING</span></h1>
          <p>Carregando sua conta...</p>
        </div>
      </main>
    )
  }

  if (!session) {
    return (
      <main className="auth-screen">
        <form
          className="auth-card"
          onSubmit={modo === 'login' ? entrar : cadastrar}
        >
          <h1>CAR<span>TUNING</span></h1>
          <p className="auth-subtitle">GARAGE SIMULATOR</p>

          <h2>
            {modo === 'login' ? 'ENTRAR NA CONTA' : 'CRIAR CONTA'}
          </h2>

          {modo === 'cadastro' && (
            <label>
              Nome de usuário
              <input
                type="text"
                value={username}
                onChange={e => setUsername(e.target.value)}
                placeholder="Como quer ser chamado?"
                minLength={3}
                maxLength={30}
                required
              />
            </label>
          )}

          <label>
            E-mail
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="seu@email.com"
              required
            />
          </label>

          <label>
            Senha
            <input
              type="password"
              value={senha}
              onChange={e => setSenha(e.target.value)}
              placeholder="Mínimo de 6 caracteres"
              minLength={6}
              required
            />
          </label>

          {mensagem && (
            <p className="auth-message" role="status">
              {mensagem}
            </p>
          )}

          <button
            className="auth-submit"
            type="submit"
            disabled={enviando}
          >
            {enviando
              ? 'AGUARDE...'
              : modo === 'login'
                ? 'ENTRAR'
                : 'CRIAR MINHA CONTA'}
          </button>

          <p className="auth-switch">
            {modo === 'login'
              ? 'Ainda não tem uma conta?'
              : 'Já possui uma conta?'}
            {' '}
            <button
              type="button"
              onClick={() => {
                setModo(modo === 'login' ? 'cadastro' : 'login')
                setMensagem('')
              }}
            >
              {modo === 'login' ? 'Cadastre-se' : 'Fazer login'}
            </button>
          </p>
        </form>
      </main>
    )
  }

  if (!profile) {
    return (
      <main className="auth-screen">
        <div className="auth-card">
          <h2>Não foi possível carregar seu perfil.</h2>
          <p>Saia da conta e tente entrar novamente.</p>
          <button className="auth-submit" onClick={sair}>
            SAIR DA CONTA
          </button>
        </div>
      </main>
    )
  }

  return (
    <main className="garage">
      <header className="topbar">
        <h1>
          CAR<span>TUNING</span>
        </h1>

        <div className="account-area">
          <div className="account-info">
            <strong>{profile.username}</strong>
            <span>
              {profile.role === 'developer'
                ? 'DESENVOLVEDOR'
                : 'JOGADOR'}
            </span>
          </div>

          <button className="logout-button" onClick={sair}>
            SAIR
          </button>
        </div>
      </header>

      <section className="workspace">
        <aside className="sidebar">
          <h2>PERSONALIZAÇÃO</h2>

          <p>PINTURA DO VEÍCULO</p>

          <div className="colors">
            {cores.map(c => (
              <button
                key={c}
                className={cor === c ? 'selected' : ''}
                style={{ background: c }}
                onClick={() => setCor(c)}
                aria-label={`Selecionar cor ${c}`}
              />
            ))}
          </div>

          <p>ACABAMENTO DA PINTURA</p>

          <div className="finish-options">
            <button
              className={acabamento === 'brilhante' ? 'active' : ''}
              onClick={() => setAcabamento('brilhante')}
            >
              Brilhante
            </button>

            <button
              className={acabamento === 'fosco' ? 'active' : ''}
              onClick={() => setAcabamento('fosco')}
            >
              Fosco
            </button>

            <button
              className={acabamento === 'metalico' ? 'active' : ''}
              onClick={() => setAcabamento('metalico')}
            >
              Metálico
            </button>
          </div>

          <p>TAMANHO DO ARO</p>

          <div className="rim-options">
            {aros.map(aro => (
              <button
                key={aro.valor}
                className={tamanhoAro === aro.valor ? 'active' : ''}
                onClick={() => setTamanhoAro(aro.valor)}
              >
                {aro.nome}
              </button>
            ))}
          </div>

          <p>PERFIL DO PNEU</p>

          <div className="tuning-control">
            <div className="control-label">
              <span>Baixo</span>
              <strong>{Math.round(perfilPneu * 100)}%</strong>
              <span>Alto</span>
            </div>

            <input
              type="range"
              min="0.65"
              max="1.5"
              step="0.05"
              value={perfilPneu}
              onChange={e => setPerfilPneu(Number(e.target.value))}
            />
          </div>

          <p>ALTURA DA SUSPENSÃO</p>

          <div className="tuning-control">
            <div className="control-label">
              <span>Original</span>
              <strong>
                {rebaixamento === 0
                  ? 'Original'
                  : `${Math.round(rebaixamento * 100)}%`}
              </strong>
              <span>Rebaixado</span>
            </div>

            <input
              type="range"
              min="0"
              max="0.20"
              step="0.005"
              value={rebaixamento}
              onChange={e => setRebaixamento(Number(e.target.value))}
            />
          </div>

          <p>VEÍCULO</p>

          <div className="vehicle-info">
            <strong>FIAT UNO MILLE SMART</strong>
            <span>MODELO 3D 2001</span>
          </div>

          <p>CONTROLES</p>

          <div className="vehicle-info">
            <span>ARRASTE O MOUSE PARA GIRAR</span>
            <span>SCROLL PARA APROXIMAR</span>
          </div>
        </aside>

        <section className="car-area">
          <div className="garage-label">
            01 / MINHA GARAGEM
          </div>

          <div className="car-view">
            <Car3D
              color={cor}
              acabamento={acabamento}
              tamanhoAro={tamanhoAro}
              perfilPneu={perfilPneu}
              rebaixamento={rebaixamento}
            />
          </div>

          <div className="bottom-info">
            <span>CAR TUNING SIMULATOR</span>
            <span>BUILD 0.6</span>
          </div>
        </section>
      </section>
    </main>
  )
}

export default App
