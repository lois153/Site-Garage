
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

function CommunityChat({ userId, username }) {
  const [mensagens, setMensagens] = useState([])
  const [texto, setTexto] = useState('')
  const [carregando, setCarregando] = useState(true)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => {
    let ativo = true

    async function carregarMensagens() {
      const { data, error } = await supabase
        .from('community_messages')
        .select('id, user_id, message, created_at')
        .order('created_at', { ascending: true })
        .limit(100)

      if (error) {
        console.error('Erro ao carregar mensagens:', error)

        if (ativo) {
          setErro('Não foi possível carregar as mensagens.')
          setCarregando(false)
        }

        return
      }

      const ids = [...new Set(data.map(item => item.user_id))]
      let perfis = []

      if (ids.length > 0) {
        const resultado = await supabase
          .from('profiles')
          .select('id, username')
          .in('id', ids)

        if (resultado.error) {
          console.error('Erro ao carregar nomes:', resultado.error)
        } else {
          perfis = resultado.data || []
        }
      }

      if (!ativo) return

      const lista = data.map(item => ({
        ...item,
        username:
          perfis.find(perfil => perfil.id === item.user_id)?.username ||
          'Jogador'
      }))

      setMensagens(lista)
      setCarregando(false)
      setErro('')
    }

    carregarMensagens()

    const canal = supabase
      .channel('chat-comunidade')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'community_messages'
        },
        () => {
          carregarMensagens()
        }
      )
      .subscribe()

    return () => {
      ativo = false
      supabase.removeChannel(canal)
    }
  }, [])

  async function enviarMensagem(event) {
    event.preventDefault()

    const mensagem = texto.trim()

    if (!mensagem || enviando) return

    setEnviando(true)
    setErro('')

    const { error } = await supabase
      .from('community_messages')
      .insert({
        user_id: userId,
        message: mensagem
      })

    if (error) {
  console.error('Erro ao enviar mensagem:', error)

  setErro(
    `Erro: ${error.message} | Código: ${error.code || 'sem código'}`
  )
} else {
  setTexto('')
}

    setEnviando(false)
  }

  function formatarHora(data) {
    return new Date(data).toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  return (
    <section className="community-page">
      <header className="community-header">
        <div>
          <span className="community-label">
            CAR TUNING SIMULATOR
          </span>

          <h2>Comunidade</h2>
          <p>Converse com outros jogadores.</p>
        </div>

        <span className="online-indicator">
          <i />
          CHAT DA COMUNIDADE
        </span>
      </header>

      <div className="chat-panel">
        <div className="chat-title">
          <div>
            <strong>Chat geral</strong>
            <span>Todos os jogadores podem participar</span>
          </div>
        </div>

        <div className="chat-messages">
          {carregando ? (
            <p className="chat-empty">
              Carregando mensagens...
            </p>
          ) : mensagens.length === 0 ? (
            <p className="chat-empty">
              Ainda não há mensagens. Seja o primeiro a conversar!
            </p>
          ) : (
            mensagens.map(mensagem => (
              <article
                className={`chat-message ${
                  mensagem.user_id === userId ? 'my-message' : ''
                }`}
                key={mensagem.id}
              >
                <div className="chat-message-info">
                  <strong>
                    {mensagem.user_id === userId
                      ? username
                      : mensagem.username}
                  </strong>

                  <span>
                    {formatarHora(mensagem.created_at)}
                  </span>
                </div>

                <p>{mensagem.message}</p>
              </article>
            ))
          )}
        </div>

        {erro && (
          <p className="chat-error">{erro}</p>
        )}

        <form className="chat-form" onSubmit={enviarMensagem}>
          <input
            type="text"
            value={texto}
            onChange={event => setTexto(event.target.value)}
            placeholder="Digite sua mensagem..."
            maxLength={500}
            disabled={enviando}
          />

          <button
            type="submit"
            disabled={enviando || !texto.trim()}
          >
            {enviando ? 'ENVIANDO...' : 'ENVIAR'}
          </button>
        </form>

        <span className="chat-counter">
          {texto.length}/500 caracteres
        </span>
      </div>
    </section>
  )
}

export default CommunityChat
