
import { useEffect, useState } from 'react'
import Car3D from './components/Car3D'
import CommunityChat from './components/CommunityChat'
import { supabase } from './lib/supabase'
import './App.css'

const CONFIGURACAO_INICIAL = {
  cor: '#d71920',
  acabamento: 'brilhante',
  tamanhoAro: 1,
  perfilPneu: 1,
  rebaixamento: 0
}

const VEICULOS = [
  {
    id: 'uno',
    nome: 'FIAT UNO MILLE SMART',
    ano: '2001'
  },
  {
    id: 'saveiro',
    nome: 'VOLKSWAGEN SAVEIRO ROBUST',
    ano: '2022'
  }
]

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

  const [pagina, setPagina] = useState('garagem')

  const [veiculoSelecionado, setVeiculoSelecionado] = useState('uno')

  const [configuracoesPorVeiculo, setConfiguracoesPorVeiculo] = useState({
    uno: { ...CONFIGURACAO_INICIAL },
    saveiro: { ...CONFIGURACAO_INICIAL }
  })

  const [cor, setCor] = useState(CONFIGURACAO_INICIAL.cor)
  const [acabamento, setAcabamento] = useState(CONFIGURACAO_INICIAL.acabamento)
  const [tamanhoAro, setTamanhoAro] = useState(CONFIGURACAO_INICIAL.tamanhoAro)
  const [perfilPneu, setPerfilPneu] = useState(CONFIGURACAO_INICIAL.perfilPneu)
  const [rebaixamento, setRebaixamento] = useState(CONFIGURACAO_INICIAL.rebaixamento)

  const [nomeCarro, setNomeCarro] = useState('')
  const [carrosSalvos, setCarrosSalvos] = useState([])
  const [salvandoCarro, setSalvandoCarro] = useState(false)
  const [carregandoCarros, setCarregandoCarros] = useState(false)
  const [mensagemCarro, setMensagemCarro] = useState('')
  const [erroCarros, setErroCarros] = useState('')

  function obterConfiguracaoAtual() {
    return {
      cor,
      acabamento,
      tamanhoAro,
      perfilPneu,
      rebaixamento
    }
  }

  function atualizarConfiguracaoVeiculo(id, configuracao) {
    setConfiguracoesPorVeiculo(lista => ({
      ...lista,
      [id]: { ...configuracao }
    }))
  }

  function trocarVeiculo(id) {
    if (id === veiculoSelecionado) return

    atualizarConfiguracaoVeiculo(
      veiculoSelecionado,
      obterConfiguracaoAtual()
    )

    const config =
      configuracoesPorVeiculo[id] || CONFIGURACAO_INICIAL

    setVeiculoSelecionado(id)
    setCor(config.cor)
    setAcabamento(config.acabamento)
    setTamanhoAro(config.tamanhoAro)
    setPerfilPneu(config.perfilPneu)
    setRebaixamento(config.rebaixamento)

    setMensagemCarro('')
  }

  useEffect(() => {
    let ativo = true

    async function carregarPerfil(userId) {
      const { data, error } = await supabase
        .from('profiles')
        .select('username, role, avatar_url')
        .eq('id', userId)
        .single()

      if (!ativo) return

      if (error) {
        console.error('Erro ao carregar perfil:', error)
        setProfile(null)
      } else {
        setProfile(data)
      }

      setCarregando(false)
    }

    async function iniciar() {
      const { data, error } = await supabase.auth.getSession()

      if (!ativo) return

      if (error) {
        console.error('Erro ao verificar sessão:', error)
        setCarregando(false)
        return
      }

      setSession(data.session)

      if (data.session) {
        await carregarPerfil(data.session.user.id)
      } else {
        setCarregando(false)
      }
    }

    iniciar()

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((_event, novaSession) => {
      if (!ativo) return

      setSession(novaSession)

      if (novaSession) {
        setCarregando(true)

        setTimeout(() => {
          if (ativo) {
            carregarPerfil(novaSession.user.id)
          }
        }, 0)
      } else {
        setProfile(null)
        setPagina('garagem')
        setCarrosSalvos([])
        setCarregando(false)
      }
    })

    return () => {
      ativo = false
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!session?.user?.id) {
      setCarrosSalvos([])
      return
    }

    carregarCarros(session.user.id)
  }, [session?.user?.id])

  async function carregarCarros(userId) {
    setCarregandoCarros(true)
    setErroCarros('')

    const { data, error } = await supabase
      .from('saved_cars')
      .select('id, car_name, model, configuration, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Erro ao carregar carros:', error)
      setErroCarros(`Não foi possível carregar os carros: ${error.message}`)
    } else {
      setCarrosSalvos(data || [])
    }

    setCarregandoCarros(false)
  }

  async function salvarCarro() {
    const nome = nomeCarro.trim()

    if (!nome) {
      setMensagemCarro('Digite um nome para o seu carro.')
      return
    }

    if (!session?.user?.id) {
      setMensagemCarro('Você precisa estar conectado para salvar.')
      return
    }

    setSalvandoCarro(true)
    setMensagemCarro('')
    setErroCarros('')

    const configuracao = obterConfiguracaoAtual()

    const { data, error } = await supabase
      .from('saved_cars')
      .insert({
        user_id: session.user.id,
        car_name: nome,
        model: veiculoSelecionado,
        configuration: configuracao
      })
      .select('id, car_name, model, configuration, created_at')
      .single()

    if (error) {
      console.error('Erro ao salvar carro:', error)
      setMensagemCarro(`Erro ao salvar: ${error.message}`)
    } else {
      setCarrosSalvos(lista => [data, ...lista])
      setNomeCarro('')
      setMensagemCarro(`Carro "${nome}" salvo com sucesso!`)
    }

    setSalvandoCarro(false)
  }

  function carregarConfiguracao(carro) {
    const config = carro.configuration || {}

    const modelo =
      carro.model === 'saveiro' ||
      carro.model?.toLowerCase().includes('saveiro')
        ? 'saveiro'
        : 'uno'

    const novaConfiguracao = {
      cor: config.cor || CONFIGURACAO_INICIAL.cor,
      acabamento: config.acabamento || CONFIGURACAO_INICIAL.acabamento,
      tamanhoAro: config.tamanhoAro ?? CONFIGURACAO_INICIAL.tamanhoAro,
      perfilPneu: config.perfilPneu ?? CONFIGURACAO_INICIAL.perfilPneu,
      rebaixamento: config.rebaixamento ?? CONFIGURACAO_INICIAL.rebaixamento
    }

    setVeiculoSelecionado(modelo)
    setCor(novaConfiguracao.cor)
    setAcabamento(novaConfiguracao.acabamento)
    setTamanhoAro(novaConfiguracao.tamanhoAro)
    setPerfilPneu(novaConfiguracao.perfilPneu)
    setRebaixamento(novaConfiguracao.rebaixamento)

    atualizarConfiguracaoVeiculo(modelo, novaConfiguracao)

    setMensagemCarro(`"${carro.car_name}" carregado na garagem.`)
    setPagina('garagem')
  }

  async function excluirCarro(carro) {
    const confirmar = window.confirm(
      `Deseja realmente excluir "${carro.car_name}"?`
    )

    if (!confirmar) return

    const { error } = await supabase
      .from('saved_cars')
      .delete()
      .eq('id', carro.id)
      .eq('user_id', session.user.id)

    if (error) {
      console.error('Erro ao excluir carro:', error)
      setErroCarros(`Não foi possível excluir: ${error.message}`)
      return
    }

    setCarrosSalvos(lista =>
      lista.filter(item => item.id !== carro.id)
    )

    setMensagemCarro(`"${carro.car_name}" foi excluído.`)
  }

  async function entrar(event) {
    event.preventDefault()
    setMensagem('')
    setEnviando(true)

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password: senha
    })

    if (error) {
      console.error('Erro no login:', error)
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
    const { error } = await supabase.auth.signOut()

    if (error) {
      console.error('Erro ao sair:', error)
      return
    }

    setEmail('')
    setSenha('')
    setMensagem('')
    setProfile(null)
    setPagina('garagem')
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

        <nav className="main-nav">
          <button
            className={pagina === 'garagem' ? 'active' : ''}
            onClick={() => setPagina('garagem')}
          >
            GARAGEM
          </button>

          <button
            className={pagina === 'comunidade' ? 'active' : ''}
            onClick={() => setPagina('comunidade')}
          >
            COMUNIDADE
          </button>
        </nav>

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

      {pagina === 'comunidade' ? (
        <CommunityChat
          userId={session.user.id}
          username={profile.username}
        />
      ) : (
        <section className="workspace">
          <aside className="sidebar">
            <h2>PERSONALIZAÇÃO</h2>

            <p>ESCOLHA SEU VEÍCULO</p>

            <div className="vehicle-selector">
              {VEICULOS.map(veiculo => (
                <button
                  key={veiculo.id}
                  className={
                    veiculoSelecionado === veiculo.id ? 'active' : ''
                  }
                  onClick={() => trocarVeiculo(veiculo.id)}
                >
                  <strong>{veiculo.nome}</strong>
                  <span>MODELO {veiculo.ano}</span>
                </button>
              ))}
            </div>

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

            <p>VEÍCULO SELECIONADO</p>

            <div className="vehicle-info">
              <strong>
                {VEICULOS.find(v => v.id === veiculoSelecionado)?.nome}
              </strong>
              <span>
                MODELO {VEICULOS.find(v => v.id === veiculoSelecionado)?.ano}
              </span>
            </div>

            <div className="save-car-section">
              <p>SALVAR PERSONALIZAÇÃO</p>

              <input
                className="car-name-input"
                type="text"
                value={nomeCarro}
                onChange={e => setNomeCarro(e.target.value)}
                placeholder="Nome do carro..."
                maxLength={40}
              />

              <button
                className="save-car-button"
                onClick={salvarCarro}
                disabled={salvandoCarro}
              >
                {salvandoCarro ? 'SALVANDO...' : 'SALVAR CARRO'}
              </button>

              {mensagemCarro && (
                <div className="car-feedback" role="status">
                  {mensagemCarro}
                </div>
              )}
            </div>

            <div className="saved-cars-section">
              <div className="saved-cars-heading">
                <p>MINHA GARAGEM</p>
                <span>{carrosSalvos.length}</span>
              </div>

              {carregandoCarros && (
                <p className="saved-cars-empty">Carregando carros...</p>
              )}

              {erroCarros && (
                <p className="saved-cars-error">{erroCarros}</p>
              )}

              {!carregandoCarros &&
                !erroCarros &&
                carrosSalvos.length === 0 && (
                  <p className="saved-cars-empty">
                    Você ainda não salvou nenhum carro.
                  </p>
                )}

              {carrosSalvos.map(carro => (
                <div className="saved-car-card" key={carro.id}>
                  <div className="saved-car-info">
                    <strong>{carro.car_name}</strong>
                    <span>
                      {carro.model === 'saveiro'
                        ? 'Volkswagen Saveiro Robust'
                        : carro.model?.includes('Uno')
                          ? carro.model
                          : 'Fiat Uno Mille Smart'}
                    </span>
                  </div>

                  <div className="saved-car-actions">
                    <button
                      className="load-car-button"
                      onClick={() => carregarConfiguracao(carro)}
                    >
                      CARREGAR
                    </button>

                    <button
                      className="delete-car-button"
                      onClick={() => excluirCarro(carro)}
                      aria-label={`Excluir ${carro.car_name}`}
                    >
                      EXCLUIR
                    </button>
                  </div>
                </div>
              ))}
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
                modeloId={veiculoSelecionado}
                color={cor}
                acabamento={acabamento}
                tamanhoAro={tamanhoAro}
                perfilPneu={perfilPneu}
                rebaixamento={rebaixamento}
              />
            </div>

            <div className="bottom-info">
              <span>CAR TUNING SIMULATOR</span>
              <span>BUILD 0.9</span>
            </div>
          </section>
        </section>
      )}
    </main>
  )
}

export default App
