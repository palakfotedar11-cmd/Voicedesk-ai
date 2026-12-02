
import { useEffect, useRef, useState } from 'react'
import {
  Activity, ArrowUpRight, AudioLines, Bot, BookOpen, Check,
  CircleHelp, Clock3, FileText, Headphones, LayoutDashboard,
  LifeBuoy, MessageSquare, Mic, MicOff, Package, Plus, Search,
  Send, Settings2, ShieldCheck, Sparkles, Ticket, Trash2,
  Volume2, VolumeX, X
} from 'lucide-react'

// Backend connection
const API = (
  import.meta.env.VITE_API_URL || 'http://127.0.0.1:8001'
).replace(/\/$/, '')

// API helper
async function api(path, options = {}) {
  let response

  try {
    response = await fetch(`${API}${path}`, options)
  } catch {
    throw new Error(
      `Cannot connect to VoiceDesk backend at ${API}. Make sure the backend is running.`
    )
  }

  const raw = await response.text()
  let data = {}

  try {
    data = raw ? JSON.parse(raw) : {}
  } catch {
    data = { detail: raw || 'Invalid server response' }
  }

  if (!response.ok) {
    throw new Error(
      typeof data.detail === 'string'
        ? data.detail
        : `Request failed with status ${response.status}`
    )
  }

  return data
}

const starterMessages = [{
  role: 'assistant',
  content:
    "Hi! I'm Desk, your VoiceDesk AI support assistant. I can help track orders, answer product questions, and create support tickets. What can I help you with today?"
}]

export default function App() {
  const [page, setPage] = useState('overview')
  const [conversationId, setConversationId] = useState(null)
  const [messages, setMessages] = useState(starterMessages)
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)

  const [listening, setListening] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [voiceEnabled, setVoiceEnabled] = useState(true)

  const [health, setHealth] = useState(null)
  const [analytics, setAnalytics] = useState(null)
  const [tickets, setTickets] = useState([])
  const [orders, setOrders] = useState([])
  const [conversations, setConversations] = useState([])
  const [documents, setDocuments] = useState([])

  const [orderSearch, setOrderSearch] = useState('')
  const [orderResult, setOrderResult] = useState(null)

  const [toast, setToast] = useState('')
  const [error, setError] = useState('')
  const [refreshing, setRefreshing] = useState(false)

  const bottomRef = useRef(null)
  const recognitionRef = useRef(null)
  const fileRef = useRef(null)
  const toastTimerRef = useRef(null)

  // Notifications
  function notify(message) {
    setToast(message)

    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current)
    }

    toastTimerRef.current = window.setTimeout(() => {
      setToast('')
    }, 2800)
  }

  // Load dashboard data
  async function refreshData() {
    setRefreshing(true)

    try {
      const [h, a, t, o, c, k] = await Promise.all([
        api('/api/health'),
        api('/api/analytics'),
        api('/api/tickets'),
        api('/api/orders'),
        api('/api/conversations'),
        api('/api/knowledge')
      ])

      setHealth(h)
      setAnalytics(a)
      setTickets(t.tickets || [])
      setOrders(o.orders || [])
      setConversations(c.conversations || [])
      setDocuments(k.documents || [])
      setError('')
    } catch (e) {
      setError(e.message)
    } finally {
      setRefreshing(false)
    }
  }

  useEffect(() => {
    refreshData()

    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current)
      }

      window.speechSynthesis?.cancel()
      recognitionRef.current?.stop()
    }
  }, [])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: 'smooth'
    })
  }, [messages, sending])

  // Send message to actual Groq-powered backend
  async function sendMessage(text = input) {
    const clean = text.trim()

    if (!clean || sending) return

    setError('')

    setMessages(prev => [
      ...prev,
      { role: 'user', content: clean }
    ])

    setInput('')
    setSending(true)

    try {
      const data = await api('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          message: clean,
          conversation_id: conversationId
        })
      })

      setConversationId(data.conversation_id)

      setMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          content: data.reply,
          intent: data.intent,
          ticket_id: data.ticket_id
        }
      ])

      if (voiceEnabled && data.reply) {
        speak(data.reply)
      }

      refreshData()

    } catch (e) {
      setMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          content: `I couldn't reach the support service: ${e.message}`
        }
      ])

      setError(e.message)

    } finally {
      setSending(false)
    }
  }

  // New conversation
  function newChat() {
    stopSpeaking()
    recognitionRef.current?.stop()

    setConversationId(null)
    setMessages(starterMessages)
    setInput('')
    setError('')
    setPage('chat')
  }

  // Text to speech
  function speak(text) {
    if (!('speechSynthesis' in window)) return

    window.speechSynthesis.cancel()

    const utterance = new SpeechSynthesisUtterance(
      text.replace(/[*#`_]/g, '')
    )

    utterance.rate = 1
    utterance.onstart = () => setSpeaking(true)
    utterance.onend = () => setSpeaking(false)
    utterance.onerror = () => setSpeaking(false)

    window.speechSynthesis.speak(utterance)
  }

  function stopSpeaking() {
    window.speechSynthesis?.cancel()
    setSpeaking(false)
  }

  // Voice input
  function startListening() {
    const SpeechRecognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition

    if (!SpeechRecognition) {
      notify(
        'Voice recognition is not supported. Try Chrome or Edge.'
      )
      return
    }

    const recognition = new SpeechRecognition()

    recognition.lang = 'en-IN'
    recognition.interimResults = false
    recognition.maxAlternatives = 1

    recognition.onresult = event => {
      const transcript =
        event.results[0][0].transcript

      setInput(transcript)
      setListening(false)
    }

    recognition.onerror = () => {
      setListening(false)
      notify('Microphone recognition failed.')
    }

    recognition.onend = () => {
      setListening(false)
    }

    recognitionRef.current = recognition

    try {
      recognition.start()
      setListening(true)
    } catch {
      setListening(false)
      notify('Could not start microphone recognition.')
    }
  }

  // Order lookup
  async function searchOrder(e) {
    e.preventDefault()

    setOrderResult(null)

    if (!orderSearch.trim()) return

    try {
      const result = await api(
        `/api/orders/${encodeURIComponent(orderSearch.trim())}`
      )

      setOrderResult(result)
    } catch (e) {
      notify(e.message)
    }
  }

  // Create support ticket
  async function createTicket() {
    const message = window.prompt(
      'Briefly describe the issue:'
    )

    if (!message?.trim()) return

    try {
      const result = await api('/api/tickets', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          message,
          category: 'Customer request',
          conversation_id: conversationId
        })
      })

      notify(`Ticket ${result.ticket_id} created`)
      refreshData()

    } catch (e) {
      notify(e.message)
    }
  }

  // Resolve ticket
  async function resolveTicket(id) {
    try {
      await api(`/api/tickets/${encodeURIComponent(id)}/resolve`, {
        method: 'PATCH'
      })

      notify('Ticket resolved')
      refreshData()

    } catch (e) {
      notify(e.message)
    }
  }

  // Upload knowledge document
  async function uploadDocument(event) {
    const file = event.target.files?.[0]

    if (!file) return

    const form = new FormData()
    form.append('file', file)

    try {
      await api('/api/knowledge/upload', {
        method: 'POST',
        body: form
      })

      notify('Knowledge document uploaded successfully')
      refreshData()

    } catch (e) {
      notify(e.message)

    } finally {
      event.target.value = ''
    }
  }

  // Delete knowledge document
  async function deleteDocument(id) {
    try {
      await api(
        `/api/knowledge/${encodeURIComponent(id)}`,
        { method: 'DELETE' }
      )

      refreshData()
      notify('Document removed')

    } catch (e) {
      notify(e.message)
    }
  }

  // Open saved conversation
  async function openConversation(id) {
    try {
      const data = await api(
        `/api/conversations/${encodeURIComponent(id)}/messages`
      )

      setConversationId(id)

      setMessages(
        data.messages?.length
          ? data.messages
          : starterMessages
      )

      setPage('chat')

    } catch (e) {
      notify(e.message)
    }
  }

  const nav = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'chat', label: 'AI Workspace', icon: MessageSquare },
    { id: 'orders', label: 'Order tracking', icon: Package },
    { id: 'tickets', label: 'Support tickets', icon: Ticket },
    { id: 'knowledge', label: 'Knowledge base', icon: BookOpen },
    { id: 'history', label: 'Conversations', icon: Clock3 }
  ]

  return (
    <div className="app-shell">

      {/* Sidebar */}
      <aside className="sidebar">

        <div className="brand">
          <div className="brand-mark">
            <AudioLines size={22} />
          </div>

          <div>
            <strong>voice<span>desk</span></strong>
            <small>AI SUPPORT PLATFORM</small>
          </div>
        </div>

        <div className="workspace-label">WORKSPACE</div>

        <nav>
          {nav.map(item => {
            const Icon = item.icon

            return (
              <button
                key={item.id}
                className={`nav-item ${page === item.id ? 'active' : ''}`}
                onClick={() => setPage(item.id)}
              >
                <Icon size={17} />
                <span>{item.label}</span>

                {item.id === 'tickets' &&
                  tickets.filter(t => t.status === 'Open').length > 0 && (
                    <b className="nav-count">
                      {tickets.filter(t => t.status === 'Open').length}
                    </b>
                  )}
              </button>
            )
          })}
        </nav>

        <div className="sidebar-bottom">

          <div className="sidebar-status">
            <span className={`status-dot ${health ? 'online' : ''}`} />

            <div>
              <b>
                {health ? 'Backend connected' : 'Connecting...'}
              </b>

              <small>
                {health?.ai_enabled
                  ? 'Groq AI engine active'
                  : 'AI engine unavailable'}
              </small>
            </div>
          </div>

          <div className="profile">
            <div className="avatar">VD</div>

            <div>
              <b>Workspace Admin</b>
              <small>Demo account</small>
            </div>

            <Settings2 size={17} />
          </div>

        </div>
      </aside>

      {/* Main area */}
      <main className="main-area">

        <header className="topbar">
          <div className="breadcrumb">
            Workspace <span>/</span>
            <b>
              {nav.find(n => n.id === page)?.label || 'Overview'}
            </b>
          </div>

          <div className="top-actions">

            <span className="system-pill">
              <span className={`status-dot ${health ? 'online' : ''}`} />
              {health ? 'Systems operational' : 'Connecting'}
            </span>

            <button
              className="icon-button"
              title="Refresh data"
              onClick={refreshData}
              disabled={refreshing}
            >
              <Activity size={17} />
            </button>

            <div className="avatar small">P</div>
          </div>
        </header>

        <div className="page-content">

          {/* Overview */}
          {page === 'overview' && (
            <Overview
              analytics={analytics}
              tickets={tickets}
              conversations={conversations}
              documents={documents}
              go={setPage}
            />
          )}

          {/* AI Workspace */}
          {page === 'chat' && (
            <section className="chat-layout">

              <div className="chat-main">

                <div className="section-heading">
                  <div>
                    <div className="eyebrow">
                      <Sparkles size={13} />
                      AI CUSTOMER EXPERIENCE
                    </div>

                    <h1>AI support workspace</h1>
                    <p>
                      Assist customers with fast, contextual support.
                    </p>
                  </div>

                  <button
                    className="button secondary"
                    onClick={newChat}
                  >
                    <Plus size={16} />
                    New conversation
                  </button>
                </div>

                <div className="chat-card">

                  <div className="chat-card-head">

                    <div className="assistant-identity">
                      <div className="bot-avatar">
                        <Bot size={20} />
                      </div>

                      <div>
                        <b>Desk AI Assistant</b>

                        <small>
                          <span className="status-dot online" />
                          {health?.ai_enabled
                            ? 'Connected to Groq AI'
                            : 'AI engine unavailable'}
                        </small>
                      </div>
                    </div>

                    <div className="chat-head-right">

                      <span className="secure-label">
                        <ShieldCheck size={13} />
                        Support session
                      </span>

                      <button
                        className="icon-button"
                        onClick={() => {
                          setVoiceEnabled(!voiceEnabled)
                          if (voiceEnabled) stopSpeaking()
                        }}
                        title="Toggle spoken responses"
                      >
                        {voiceEnabled
                          ? <Volume2 size={17} />
                          : <VolumeX size={17} />}
                      </button>

                    </div>
                  </div>

                  <div className="messages">

                    {messages.map((m, i) => (
                      <div
                        className={`message-row ${m.role}`}
                        key={i}
                      >
                        {m.role === 'assistant' && (
                          <div className="message-avatar">
                            <Bot size={16} />
                          </div>
                        )}

                        <div className="message-content">

                          <div className="bubble">
                            {m.content}
                          </div>

                          <div className="message-meta">
                            {m.role === 'assistant' ? 'Desk AI' : 'You'}

                            {m.intent && (
                              <span className="intent-tag">
                                {m.intent.replaceAll('_', ' ')}
                              </span>
                            )}

                            {m.ticket_id && (
                              <span className="intent-tag">
                                Ticket: {m.ticket_id}
                              </span>
                            )}
                          </div>

                        </div>
                      </div>
                    ))}

                    {sending && (
                      <div className="message-row assistant">
                        <div className="message-avatar">
                          <Bot size={16} />
                        </div>

                        <div className="bubble typing">
                          <i />
                          <i />
                          <i />
                        </div>
                      </div>
                    )}

                    <div ref={bottomRef} />
                  </div>

                  <div className="suggestions">
                    <span>TRY ASKING</span>

                    {[
                      'Track order 1001',
                      'What is your refund policy?',
                      'I need a human agent'
                    ].map(s => (
                      <button
                        key={s}
                        onClick={() => sendMessage(s)}
                        disabled={sending}
                      >
                        {s}
                      </button>
                    ))}
                  </div>

                  <form
                    className="composer"
                    onSubmit={e => {
                      e.preventDefault()
                      sendMessage()
                    }}
                  >

                    <button
                      type="button"
                      className={`mic-button ${listening ? 'listening' : ''}`}
                      onClick={
                        listening
                          ? () => recognitionRef.current?.stop()
                          : startListening
                      }
                      title="Voice input"
                    >
                      {listening
                        ? <MicOff size={19} />
                        : <Mic size={19} />}
                    </button>

                    <input
                      value={input}
                      onChange={e => setInput(e.target.value)}
                      placeholder="Type your message or use voice..."
                      disabled={sending}
                    />

                    <button
                      type="submit"
                      className="send-button"
                      disabled={!input.trim() || sending}
                    >
                      <Send size={17} />
                    </button>

                  </form>

                  <div className="composer-foot">
                    <span>
                      <ShieldCheck size={12} />
                      AI responses may need verification
                    </span>

                    <span>Press Enter to send</span>
                  </div>

                </div>
              </div>

              {/* Chat insights */}
              <aside className="chat-side">

                <div className="side-card">

                  <div className="side-card-title">
                    <span>SESSION INSIGHTS</span>
                    <Activity size={16} />
                  </div>

                  <div className="insight-row">
                    <span>Conversation ID</span>
                    <b className="mono">
                      {conversationId
                        ? conversationId.slice(0, 8)
                        : 'New session'}
                    </b>
                  </div>

                  <div className="insight-row">
                    <span>Messages</span>
                    <b>
                      {messages.filter(m => m.role === 'user').length}
                    </b>
                  </div>

                  <div className="insight-row">
                    <span>AI status</span>
                    <b className="green-text">
                      {health?.ai_enabled ? 'Active' : 'Unavailable'}
                    </b>
                  </div>

                  <div className="side-divider" />

                  <button
                    className="button full secondary"
                    onClick={createTicket}
                  >
                    <LifeBuoy size={15} />
                    Create support ticket
                  </button>

                </div>

                <div className="side-card">

                  <div className="side-card-title">
                    <span>QUICK ACTIONS</span>
                    <Sparkles size={16} />
                  </div>

                  <button
                    className="quick-action"
                    onClick={() => setPage('orders')}
                  >
                    <Package size={16} />
                    Look up an order
                    <ArrowUpRight size={14} />
                  </button>

                  <button
                    className="quick-action"
                    onClick={() => setPage('knowledge')}
                  >
                    <BookOpen size={16} />
                    Browse knowledge base
                    <ArrowUpRight size={14} />
                  </button>

                  <button
                    className="quick-action"
                    onClick={() => setPage('tickets')}
                  >
                    <Ticket size={16} />
                    Manage tickets
                    <ArrowUpRight size={14} />
                  </button>

                </div>

                <div className="tip-card">
                  <Sparkles size={17} />
                  <b>Pro tip</b>
                  <p>
                    Upload your product FAQs and support policies
                    to the Knowledge Base so the assistant can
                    use them when answering customers.
                  </p>
                </div>

              </aside>
            </section>
          )}

          {/* Orders */}
          {page === 'orders' && (
            <div className="standard-page">

              <PageHeading
                eyebrow="CUSTOMER OPERATIONS"
                title="Order tracking"
                subtitle="Look up order records stored in your local database."
              />

              <div className="search-panel">
                <form onSubmit={searchOrder}>
                  <Search size={19} />

                  <input
                    value={orderSearch}
                    onChange={e => setOrderSearch(e.target.value)}
                    placeholder="Enter order ID, e.g. 1001"
                  />

                  <button className="button primary">
                    Find order
                  </button>
                </form>
              </div>

              {orderResult && (
                <div className="order-detail panel">

                  <div className="order-icon">
                    <Package size={24} />
                  </div>

                  <div className="order-info">
                    <span className="eyebrow">
                      ORDER #{orderResult.order_id}
                    </span>

                    <h2>{orderResult.item}</h2>
                    <p>{orderResult.customer_name}</p>
                  </div>

                  <span className={`badge ${orderResult.status.toLowerCase()}`}>
                    {orderResult.status}
                  </span>

                  <div className="order-facts">
                    <div>
                      <small>Current location</small>
                      <b>{orderResult.location}</b>
                    </div>

                    <div>
                      <small>Delivery estimate</small>
                      <b>{orderResult.delivery_estimate}</b>
                    </div>
                  </div>

                </div>
              )}

              <div className="panel table-panel">

                <div className="panel-title">
                  <div>
                    <h3>Demo orders</h3>
                    <p>
                      Sample records for testing the order lookup workflow.
                    </p>
                  </div>

                  <span className="count-label">
                    {orders.length} records
                  </span>
                </div>

                <DataTable
                  headers={['ORDER ID', 'CUSTOMER', 'ITEM', 'STATUS', 'DELIVERY']}
                  rows={orders.map(o => [
                    o.order_id,
                    o.customer_name,
                    o.item,
                    o.status,
                    o.delivery_estimate
                  ])}
                />

              </div>
            </div>
          )}

          {/* Tickets */}
          {page === 'tickets' && (
            <div className="standard-page">

              <PageHeading
                eyebrow="CUSTOMER OPERATIONS"
                title="Support tickets"
                subtitle="Review and resolve customer support requests."
                action={
                  <button className="button primary" onClick={createTicket}>
                    <Plus size={16} />
                    New ticket
                  </button>
                }
              />

              <div className="mini-stats">
                <MiniStat label="Total tickets" value={tickets.length} />
                <MiniStat
                  label="Open"
                  value={tickets.filter(t => t.status === 'Open').length}
                />
                <MiniStat
                  label="Resolved"
                  value={tickets.filter(t => t.status === 'Resolved').length}
                />
              </div>

              <div className="panel table-panel">

                <div className="panel-title">
                  <div>
                    <h3>Ticket queue</h3>
                    <p>
                      Tickets created through the AI workspace and support form.
                    </p>
                  </div>
                </div>

                {tickets.length ? (
                  <div className="ticket-list">

                    {tickets.map(t => (
                      <div className="ticket-row" key={t.id}>

                        <div className="ticket-icon">
                          <Ticket size={18} />
                        </div>

                        <div className="ticket-main">
                          <b>{t.id}</b>
                          <p>{t.message}</p>
                          <small>
                            {t.category} · {new Date(t.created_at).toLocaleString()}
                          </small>
                        </div>

                        <span className={`badge ${t.status.toLowerCase()}`}>
                          {t.status}
                        </span>

                        {t.status === 'Open' && (
                          <button
                            className="button tiny secondary"
                            onClick={() => resolveTicket(t.id)}
                          >
                            <Check size={14} />
                            Resolve
                          </button>
                        )}

                      </div>
                    ))}

                  </div>
                ) : (
                  <Empty
                    icon={Ticket}
                    title="No support tickets yet"
                    text="Create a ticket or ask the AI assistant for human support."
                  />
                )}

              </div>
            </div>
          )}

          {/* Knowledge base */}
          {page === 'knowledge' && (
            <div className="standard-page">

              <PageHeading
                eyebrow="AI KNOWLEDGE"
                title="Knowledge base"
                subtitle="Upload product FAQs and policies to ground AI support responses."
                action={
                  <button
                    className="button primary"
                    onClick={() => fileRef.current?.click()}
                  >
                    <Plus size={16} />
                    Upload document
                  </button>
                }
              />

              <input
                ref={fileRef}
                type="file"
                accept=".txt,.md,text/plain,text/markdown"
                hidden
                onChange={uploadDocument}
              />

              <div
                className="upload-zone"
                onClick={() => fileRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={e => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    fileRef.current?.click()
                  }
                }}
              >
                <div className="upload-icon">
                  <FileText size={24} />
                </div>

                <h3>Add your support knowledge</h3>

                <p>
                  Choose a .txt or .md file, up to 1 MB.
                  The content will be available to the assistant during chat.
                </p>

                <button
                  type="button"
                  className="button secondary"
                  onClick={e => {
                    e.stopPropagation()
                    fileRef.current?.click()
                  }}
                >
                  Choose file
                </button>
              </div>

              <div className="panel table-panel">

                <div className="panel-title">
                  <div>
                    <h3>Uploaded documents</h3>
                    <p>
                      Knowledge sources stored in the local SQLite database.
                    </p>
                  </div>

                  <span className="count-label">
                    {documents.length} sources
                  </span>
                </div>

                {documents.length ? (
                  documents.map(d => (
                    <div className="document-row" key={d.id}>

                      <div className="doc-icon">
                        <FileText size={18} />
                      </div>

                      <div className="doc-info">
                        <b>{d.filename}</b>
                        <small>
                          {Number(d.characters || 0).toLocaleString()} characters
                          {' · Added '}
                          {new Date(d.created_at).toLocaleDateString()}
                        </small>
                      </div>

                      <button
                        className="icon-button danger"
                        onClick={() => deleteDocument(d.id)}
                        title="Delete document"
                      >
                        <Trash2 size={16} />
                      </button>

                    </div>
                  ))
                ) : (
                  <Empty
                    icon={BookOpen}
                    title="Your knowledge base is empty"
                    text="Upload a policy or FAQ document to get started."
                  />
                )}

              </div>

              <div className="notice">
                <ShieldCheck size={17} />

                <span>
                  <b>How retrieval works:</b> VoiceDesk searches
                  uploaded text for matching terms and includes
                  relevant excerpts in the AI prompt. This starter
                  uses lexical retrieval, not vector embeddings.
                </span>
              </div>

            </div>
          )}

          {/* Conversation history */}
          {page === 'history' && (
            <div className="standard-page">

              <PageHeading
                eyebrow="CUSTOMER OPERATIONS"
                title="Conversations"
                subtitle="Browse saved customer conversations and reopen their history."
              />

              <div className="panel table-panel">

                {conversations.length ? (
                  conversations.map(c => (
                    <button
                      className="conversation-row"
                      key={c.id}
                      onClick={() => openConversation(c.id)}
                    >
                      <div className="conversation-icon">
                        <MessageSquare size={17} />
                      </div>

                      <div className="conversation-info">
                        <b>{c.title}</b>
                        <small>
                          {c.message_count} messages · Updated
                          {' '}
                          {new Date(c.updated_at).toLocaleString()}
                        </small>
                      </div>

                      <ArrowUpRight size={16} />
                    </button>
                  ))
                ) : (
                  <Empty
                    icon={MessageSquare}
                    title="No conversations yet"
                    text="Start chatting with Desk AI to create your first conversation."
                  />
                )}

              </div>
            </div>
          )}

          {/* Global error banner */}
          {error && (
            <div className="error-banner">
              <CircleHelp size={15} />
              {error}

              <button onClick={() => setError('')}>
                <X size={14} />
              </button>
            </div>
          )}

        </div>
      </main>

      {/* Toast notification */}
      {toast && (
        <div className="toast">
          <Check size={16} />
          {toast}
        </div>
      )}

    </div>
  )
}


// Page heading
function PageHeading({ eyebrow, title, subtitle, action }) {
  return (
    <div className="section-heading">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>

      {action}
    </div>
  )
}


// Dashboard overview
function Overview({
  analytics,
  tickets,
  conversations,
  documents = [],
  go
}) {
  const stats = [
    {
      label: 'Conversations',
      value: analytics?.total_conversations ?? '—',
      icon: MessageSquare,
      note: 'Saved sessions'
    },
    {
      label: 'Messages handled',
      value: analytics?.total_messages ?? '—',
      icon: Activity,
      note: 'Across all sessions'
    },
    {
      label: 'Open tickets',
      value: analytics?.open_tickets ?? '—',
      icon: Ticket,
      note: 'Awaiting resolution'
    },
    {
      label: 'Knowledge sources',
      value: documents.length,
      icon: BookOpen,
      note: 'Uploaded FAQs and policies'
    }
  ]

  return (
    <div className="standard-page">

      <div className="welcome-banner">

        <div>
          <div className="eyebrow light">
            <Sparkles size={13} />
            YOUR AI SUPPORT COMMAND CENTER
          </div>

          <h1>Good to see you.</h1>

          <p>
            Here's what's happening across your customer support workspace.
          </p>

          <button
            className="button white"
            onClick={() => go('chat')}
          >
            Open AI workspace
            <ArrowUpRight size={15} />
          </button>
        </div>

        <div className="welcome-art">
          <div className="orb orb-one" />
          <div className="orb orb-two" />

          <div className="orb-center">
            <Headphones size={48} />
          </div>
        </div>

      </div>

      <div className="stats-grid">

        {stats.map(s => (
          <div className="stat-card" key={s.label}>

            <div className="stat-top">
              <span>{s.label}</span>

              <div className="stat-icon">
                <s.icon size={18} />
              </div>
            </div>

            <strong>{s.value}</strong>
            <small>{s.note}</small>

          </div>
        ))}

      </div>

      <div className="overview-grid">

        <div className="panel">

          <div className="panel-title">
            <div>
              <h3>Recent conversations</h3>
              <p>Latest saved customer sessions</p>
            </div>

            <button
              className="text-button"
              onClick={() => go('history')}
            >
              View all
              <ArrowUpRight size={14} />
            </button>
          </div>

          {conversations.slice(0, 5).length ? (
            conversations.slice(0, 5).map(c => (
              <div className="recent-row" key={c.id}>
                <div className="recent-icon">
                  <MessageSquare size={16} />
                </div>

                <div>
                  <b>{c.title}</b>
                  <small>
                    {c.message_count} messages ·
                    {' '}
                    {new Date(c.updated_at).toLocaleDateString()}
                  </small>
                </div>
              </div>
            ))
          ) : (
            <Empty
              icon={MessageSquare}
              title="No conversations yet"
              text="Your conversations will appear here."
            />
          )}

        </div>

        <div className="panel">

          <div className="panel-title">
            <div>
              <h3>Support queue</h3>
              <p>Latest customer requests</p>
            </div>

            <button
              className="text-button"
              onClick={() => go('tickets')}
            >
              Manage
              <ArrowUpRight size={14} />
            </button>
          </div>

          {tickets.slice(0, 5).length ? (
            tickets.slice(0, 5).map(t => (
              <div className="queue-row" key={t.id}>
                <div className="queue-dot" />

                <div>
                  <b>{t.id}</b>
                  <small>{t.category}</small>
                </div>

                <span className={`badge ${t.status.toLowerCase()}`}>
                  {t.status}
                </span>
              </div>
            ))
          ) : (
            <Empty
              icon={Ticket}
              title="Queue is clear"
              text="New support tickets will appear here."
            />
          )}

        </div>

      </div>

      <div className="bottom-callout">

        <div className="callout-icon">
          <BookOpen size={21} />
        </div>

        <div>
          <b>Make your assistant more helpful</b>
          <p>
            Upload company policies, FAQs and product information
            to your knowledge base.
          </p>
        </div>

        <button
          className="button secondary"
          onClick={() => go('knowledge')}
        >
          Set up knowledge base
          <ArrowUpRight size={15} />
        </button>

      </div>

    </div>
  )
}


// Reusable components
function MiniStat({ label, value }) {
  return (
    <div className="mini-stat">
      <small>{label}</small>
      <b>{value}</b>
    </div>
  )
}

function Empty({ icon: Icon, title, text }) {
  return (
    <div className="empty-state">
      <div><Icon size={21} /></div>
      <b>{title}</b>
      <p>{text}</p>
    </div>
  )
}

function DataTable({ headers, rows }) {
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            {headers.map(h => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>

        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((v, j) => (
                <td key={j}>
                  {j === 3
                    ? (
                      <span className={`badge ${String(v).toLowerCase()}`}>
                        {v}
                      </span>
                    )
                    : v}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
