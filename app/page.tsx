'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { useLyzrAgentEvents } from '@/lib/lyzrAgentEvents'
import { AgentActivityPanel } from '@/components/AgentActivityPanel'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { FiRefreshCw, FiUser, FiClock, FiSend, FiChevronLeft, FiChevronRight, FiAlertCircle, FiMessageSquare, FiActivity } from 'react-icons/fi'
import { HiHandRaised } from 'react-icons/hi2'

// --- Constants ---
const AGENT_ID = '6994229fd1bacaff54ca7f1c'
const AGENT_NAME = 'Greeting Agent'

const MOOD_OPTIONS = ['Happy', 'Tired', 'Excited', 'Curious', 'Chill']

// --- Theme ---
const THEME_VARS: React.CSSProperties & Record<string, string> = {
  '--background': '350 30% 98%',
  '--foreground': '350 30% 10%',
  '--card': '350 30% 96%',
  '--card-foreground': '350 30% 10%',
  '--primary': '346 77% 50%',
  '--primary-foreground': '350 30% 98%',
  '--secondary': '350 25% 92%',
  '--secondary-foreground': '350 30% 15%',
  '--accent': '330 65% 45%',
  '--accent-foreground': '350 30% 98%',
  '--muted': '350 20% 90%',
  '--muted-foreground': '350 20% 45%',
  '--border': '350 25% 88%',
  '--input': '350 20% 80%',
  '--ring': '346 77% 50%',
  '--destructive': '0 84% 60%',
  '--sidebar-background': '350 28% 95%',
  '--sidebar-foreground': '350 30% 10%',
  '--sidebar-border': '350 25% 88%',
  '--sidebar-primary': '346 77% 50%',
  '--radius': '0.875rem',
}

// --- Types ---
interface GreetingEntry {
  id: string
  name: string
  mood: string
  greeting: string
  tone: string
  timestamp: number
}

// --- Helpers ---

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part
  )
}

function generateId() {
  return Math.random().toString(36).substring(2, 10) + Date.now().toString(36)
}

function relativeTime(ts: number): string {
  const diff = Date.now() - ts
  const seconds = Math.floor(diff / 1000)
  if (seconds < 60) return 'just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

// --- Sample Data ---
const SAMPLE_GREETINGS: GreetingEntry[] = [
  {
    id: 'sample-1',
    name: 'Alice',
    mood: 'Excited',
    greeting: 'Hey Alice! What an exciting day it is! Your enthusiasm is absolutely contagious -- keep riding that wave of energy and let it carry you to amazing things today!',
    tone: 'enthusiastic',
    timestamp: Date.now() - 120000,
  },
  {
    id: 'sample-2',
    name: 'Marcus',
    mood: 'Tired',
    greeting: 'Hello Marcus, take a deep breath. I know you are feeling tired, but remember that rest is productive too. Be gentle with yourself today -- you have already accomplished more than you realize.',
    tone: 'gentle',
    timestamp: Date.now() - 300000,
  },
  {
    id: 'sample-3',
    name: 'Priya',
    mood: 'Curious',
    greeting: 'Welcome, Priya! Your curiosity is a superpower. The fact that you are here asking questions and exploring means you are on the path to discovery. What will you learn today?',
    tone: 'inspiring',
    timestamp: Date.now() - 600000,
  },
  {
    id: 'sample-4',
    name: 'James',
    mood: 'Happy',
    greeting: 'Hi James! Your happiness is radiating through the screen! Keep that beautiful smile going -- it brightens everything around you.',
    tone: 'warm',
    timestamp: Date.now() - 900000,
  },
]

// --- Sub-components ---

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
      <div className="w-20 h-20 rounded-full flex items-center justify-center mb-6" style={{ background: 'hsl(346 77% 50% / 0.1)' }}>
        <HiHandRaised className="w-10 h-10" style={{ color: 'hsl(346, 77%, 50%)' }} />
      </div>
      <h3 className="text-xl font-semibold mb-2 text-foreground">Type your name and let me greet you!</h3>
      <p className="text-muted-foreground text-sm max-w-sm">Enter your name above, pick a mood if you like, and I will craft a personalized greeting just for you.</p>
    </div>
  )
}

function LoadingState() {
  return (
    <div className="p-8 space-y-4">
      <div className="flex items-center gap-3 mb-6">
        <Skeleton className="h-10 w-10 rounded-full" />
        <div className="space-y-2 flex-1">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-3 w-16" />
        </div>
      </div>
      <Skeleton className="h-5 w-full" />
      <Skeleton className="h-5 w-5/6" />
      <Skeleton className="h-5 w-4/6" />
      <Skeleton className="h-5 w-3/4" />
    </div>
  )
}

function ErrorState({ error, onRetry }: { error: string; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-6 text-center">
      <div className="w-16 h-16 rounded-full flex items-center justify-center mb-4" style={{ background: 'hsl(0 84% 60% / 0.1)' }}>
        <FiAlertCircle className="w-8 h-8" style={{ color: 'hsl(0, 84%, 60%)' }} />
      </div>
      <h3 className="text-lg font-semibold mb-2 text-foreground">Oops, something went wrong</h3>
      <p className="text-muted-foreground text-sm mb-4 max-w-sm">{error}</p>
      <Button onClick={onRetry} variant="outline" className="gap-2">
        <FiRefreshCw className="w-4 h-4" />
        Try Again
      </Button>
    </div>
  )
}

function GreetingCard({ entry, onRefresh, isRefreshing }: { entry: GreetingEntry; onRefresh: () => void; isRefreshing: boolean }) {
  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full flex items-center justify-center text-white font-semibold text-sm" style={{ background: 'hsl(346, 77%, 50%)' }}>
            {entry.name.charAt(0).toUpperCase()}
          </div>
          <div>
            <p className="font-semibold text-foreground">{entry.name}</p>
            {entry.mood && <p className="text-xs text-muted-foreground">Feeling {entry.mood.toLowerCase()}</p>}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {entry.tone && (
            <Badge variant="secondary" className="text-xs capitalize" style={{ background: 'hsl(346 77% 50% / 0.1)', color: 'hsl(346, 77%, 50%)' }}>
              {entry.tone}
            </Badge>
          )}
          <Button variant="ghost" size="icon" onClick={onRefresh} disabled={isRefreshing} className="h-8 w-8 rounded-full hover:bg-secondary">
            <FiRefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} style={{ color: 'hsl(346, 77%, 50%)' }} />
          </Button>
        </div>
      </div>
      <div className="text-foreground text-base leading-relaxed" style={{ letterSpacing: '-0.01em', lineHeight: '1.55' }}>
        {renderMarkdown(entry.greeting)}
      </div>
    </div>
  )
}

function HistoryItem({ entry, isActive }: { entry: GreetingEntry; isActive: boolean }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(interval)
  }, [])
  return (
    <div className={`p-3 rounded-lg cursor-default transition-all duration-200 ${isActive ? 'ring-1' : 'hover:bg-secondary/50'}`} style={isActive ? { background: 'hsl(346 77% 50% / 0.08)', borderColor: 'hsl(346, 77%, 50%)' } : {}}>
      <div className="flex items-center gap-2 mb-1">
        <div className="w-6 h-6 rounded-full flex items-center justify-center text-white text-[10px] font-semibold flex-shrink-0" style={{ background: 'hsl(346, 77%, 50%)' }}>
          {entry.name.charAt(0).toUpperCase()}
        </div>
        <span className="font-medium text-sm text-foreground truncate">{entry.name}</span>
        {entry.mood && (
          <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 flex-shrink-0">{entry.mood}</Badge>
        )}
      </div>
      <p className="text-xs text-muted-foreground line-clamp-2 ml-8">{entry.greeting}</p>
      <div className="flex items-center gap-1 mt-1 ml-8">
        <FiClock className="w-3 h-3 text-muted-foreground" />
        <span className="text-[10px] text-muted-foreground">{relativeTime(entry.timestamp)}</span>
      </div>
    </div>
  )
}

function AgentInfoCard({ activeAgentId }: { activeAgentId: string | null }) {
  const isActive = activeAgentId === AGENT_ID
  return (
    <div className="p-3 rounded-lg border border-border bg-card/50">
      <div className="flex items-center gap-2">
        <div className={`w-2 h-2 rounded-full flex-shrink-0 ${isActive ? 'bg-green-500 animate-pulse' : 'bg-muted-foreground/40'}`} />
        <FiActivity className="w-3.5 h-3.5 text-muted-foreground" />
        <span className="text-xs font-medium text-foreground">{AGENT_NAME}</span>
      </div>
      <p className="text-[10px] text-muted-foreground mt-1 ml-[18px]">Personalized greeting generation</p>
    </div>
  )
}

// --- Main Page ---

export default function Page() {
  // Form state
  const [name, setName] = useState('')
  const [mood, setMood] = useState('')
  const [customMood, setCustomMood] = useState('')

  // UI state
  const [loading, setLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [currentGreeting, setCurrentGreeting] = useState<GreetingEntry | null>(null)
  const [history, setHistory] = useState<GreetingEntry[]>([])
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [showSample, setShowSample] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [showActivityPanel, setShowActivityPanel] = useState(false)

  // Agent events
  const [sessionId, setSessionId] = useState<string | null>(null)
  const agentEvents = useLyzrAgentEvents(sessionId)

  // Ref for last used name/mood (for refresh)
  const lastRequestRef = useRef<{ name: string; mood: string }>({ name: '', mood: '' })

  // Sample data toggle
  useEffect(() => {
    if (showSample) {
      setHistory(SAMPLE_GREETINGS)
      setCurrentGreeting(SAMPLE_GREETINGS[0])
    } else {
      setHistory([])
      setCurrentGreeting(null)
    }
    setError(null)
  }, [showSample])

  const effectiveMood = mood === '__custom__' ? customMood : mood

  const callGreetingAgent = useCallback(async (reqName: string, reqMood: string) => {
    setLoading(true)
    setError(null)
    setActiveAgentId(AGENT_ID)
    agentEvents.setProcessing(true)

    const moodPart = reqMood ? ` I'm feeling ${reqMood}.` : ''
    const message = `My name is ${reqName}.${moodPart} Please greet me!`

    lastRequestRef.current = { name: reqName, mood: reqMood }

    try {
      const result = await callAIAgent(message, AGENT_ID)

      if (result?.session_id) {
        setSessionId(result.session_id)
      }

      if (result?.success) {
        let parsedResult = result?.response?.result
        if (typeof parsedResult === 'string') {
          try { parsedResult = JSON.parse(parsedResult) } catch { /* use as-is */ }
        }

        const greeting = parsedResult?.greeting ?? parsedResult?.text ?? result?.response?.message ?? ''
        const tone = parsedResult?.tone ?? ''

        const entry: GreetingEntry = {
          id: generateId(),
          name: reqName,
          mood: reqMood,
          greeting: typeof greeting === 'string' ? greeting : JSON.stringify(greeting),
          tone: typeof tone === 'string' ? tone : '',
          timestamp: Date.now(),
        }

        setCurrentGreeting(entry)
        setHistory(prev => [entry, ...prev])
      } else {
        setError(result?.error ?? result?.response?.message ?? 'Failed to generate greeting. Please try again.')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred.')
    } finally {
      setLoading(false)
      setActiveAgentId(null)
      agentEvents.setProcessing(false)
    }
  }, [agentEvents])

  const handleSubmit = () => {
    if (!name.trim()) return
    callGreetingAgent(name.trim(), effectiveMood)
  }

  const handleRefresh = () => {
    if (!currentGreeting) return
    setRefreshing(true)
    setActiveAgentId(AGENT_ID)
    agentEvents.setProcessing(true)

    const moodPart = currentGreeting.mood ? ` I'm feeling ${currentGreeting.mood}.` : ''
    const message = `My name is ${currentGreeting.name}.${moodPart} Please greet me with a different variation!`

    callAIAgent(message, AGENT_ID).then(result => {
      if (result?.session_id) {
        setSessionId(result.session_id)
      }

      if (result?.success) {
        let parsedResult = result?.response?.result
        if (typeof parsedResult === 'string') {
          try { parsedResult = JSON.parse(parsedResult) } catch { /* use as-is */ }
        }

        const greeting = parsedResult?.greeting ?? parsedResult?.text ?? result?.response?.message ?? ''
        const tone = parsedResult?.tone ?? ''

        const entry: GreetingEntry = {
          id: generateId(),
          name: currentGreeting.name,
          mood: currentGreeting.mood,
          greeting: typeof greeting === 'string' ? greeting : JSON.stringify(greeting),
          tone: typeof tone === 'string' ? tone : '',
          timestamp: Date.now(),
        }

        setCurrentGreeting(entry)
        setHistory(prev => [entry, ...prev])
      } else {
        setError(result?.error ?? 'Failed to regenerate greeting.')
      }
    }).catch(err => {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred.')
    }).finally(() => {
      setRefreshing(false)
      setActiveAgentId(null)
      agentEvents.setProcessing(false)
    })
  }

  const handleRetry = () => {
    setError(null)
    if (lastRequestRef.current.name) {
      callGreetingAgent(lastRequestRef.current.name, lastRequestRef.current.mood)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && name.trim()) {
      handleSubmit()
    }
  }

  const displayHistory = showSample ? SAMPLE_GREETINGS : history
  const displayGreeting = showSample ? SAMPLE_GREETINGS[0] : currentGreeting

  return (
    <div style={THEME_VARS} className="min-h-screen bg-background text-foreground font-sans" >
      {/* Gradient background */}
      <div className="fixed inset-0 pointer-events-none" style={{ background: 'linear-gradient(135deg, hsl(350, 35%, 97%) 0%, hsl(340, 30%, 95%) 35%, hsl(330, 25%, 96%) 70%, hsl(355, 30%, 97%) 100%)' }} />

      <div className="relative z-10 flex h-screen overflow-hidden">
        {/* Sidebar */}
        <div className={`flex-shrink-0 transition-all duration-300 ease-in-out border-r border-border ${sidebarOpen ? 'w-80' : 'w-0'} overflow-hidden`} style={{ background: 'hsl(350, 28%, 95%)' }}>
          <div className="w-80 h-full flex flex-col">
            {/* Sidebar Header */}
            <div className="p-4 border-b border-border flex items-center justify-between flex-shrink-0">
              <div className="flex items-center gap-2">
                <FiMessageSquare className="w-4 h-4" style={{ color: 'hsl(346, 77%, 50%)' }} />
                <h2 className="text-sm font-semibold text-foreground">Recent Greetings</h2>
              </div>
              <Badge variant="secondary" className="text-[10px]">{displayHistory.length}</Badge>
            </div>

            {/* Sidebar Content */}
            <ScrollArea className="flex-1">
              <div className="p-3 space-y-2">
                {displayHistory.length === 0 ? (
                  <div className="text-center py-12 px-4">
                    <FiClock className="w-8 h-8 mx-auto mb-3 text-muted-foreground/40" />
                    <p className="text-xs text-muted-foreground">Your greeting history will appear here</p>
                  </div>
                ) : (
                  displayHistory.map((entry) => (
                    <HistoryItem key={entry.id} entry={entry} isActive={displayGreeting?.id === entry.id} />
                  ))
                )}
              </div>
            </ScrollArea>

            {/* Agent Info */}
            <div className="p-3 border-t border-border flex-shrink-0">
              <AgentInfoCard activeAgentId={activeAgentId} />
            </div>
          </div>
        </div>

        {/* Sidebar Toggle */}
        <button onClick={() => setSidebarOpen(!sidebarOpen)} className="absolute left-0 top-1/2 -translate-y-1/2 z-20 transition-all duration-300 ease-in-out flex items-center justify-center w-6 h-12 rounded-r-lg border border-l-0 border-border bg-card hover:bg-secondary shadow-sm" style={{ left: sidebarOpen ? '320px' : '0px' }}>
          {sidebarOpen ? <FiChevronLeft className="w-3.5 h-3.5 text-muted-foreground" /> : <FiChevronRight className="w-3.5 h-3.5 text-muted-foreground" />}
        </button>

        {/* Main Content */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Header */}
          <header className="flex-shrink-0 border-b border-border px-6 py-4 flex items-center justify-between" style={{ background: 'hsl(350, 30%, 96% / 0.8)', backdropFilter: 'blur(16px)' }}>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: 'linear-gradient(135deg, hsl(346, 77%, 50%), hsl(330, 65%, 45%))' }}>
                <HiHandRaised className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-semibold text-foreground" style={{ letterSpacing: '-0.01em' }}>GreetBot</h1>
                <p className="text-xs text-muted-foreground">Personalized greetings powered by AI</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground cursor-pointer">Sample Data</Label>
                <Switch id="sample-toggle" checked={showSample} onCheckedChange={setShowSample} />
              </div>
              <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={() => setShowActivityPanel(!showActivityPanel)}>
                <FiActivity className="w-3.5 h-3.5" />
                Activity
              </Button>
            </div>
          </header>

          {/* Content Area */}
          <div className="flex-1 flex overflow-hidden">
            {/* Main Panel */}
            <div className="flex-1 flex flex-col items-center overflow-y-auto py-8 px-4">
              <div className="w-full max-w-2xl space-y-6">
                {/* Input Form */}
                <Card className="border-border shadow-md" style={{ background: 'hsl(350, 30%, 96% / 0.75)', backdropFilter: 'blur(16px)', borderRadius: '0.875rem' }}>
                  <CardContent className="pt-6 pb-5 px-6">
                    <div className="flex flex-col sm:flex-row gap-3">
                      <div className="flex-1">
                        <Label htmlFor="name-input" className="text-xs font-medium text-muted-foreground mb-1.5 block">Your Name</Label>
                        <div className="relative">
                          <FiUser className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                          <Input id="name-input" placeholder="Enter your name..." value={name} onChange={(e) => setName(e.target.value)} onKeyDown={handleKeyDown} className="pl-10 bg-background/60 border-border focus:ring-2" style={{ borderRadius: '0.625rem', '--tw-ring-color': 'hsl(346, 77%, 50% / 0.3)' } as React.CSSProperties} />
                        </div>
                      </div>
                      <div className="sm:w-40">
                        <Label className="text-xs font-medium text-muted-foreground mb-1.5 block">Mood (optional)</Label>
                        <Select value={mood} onValueChange={setMood}>
                          <SelectTrigger className="bg-background/60 border-border" style={{ borderRadius: '0.625rem' }}>
                            <SelectValue placeholder="Pick mood..." />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">No mood</SelectItem>
                            {MOOD_OPTIONS.map(m => (
                              <SelectItem key={m} value={m}>{m}</SelectItem>
                            ))}
                            <SelectItem value="__custom__">Custom...</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="flex items-end">
                        <Button onClick={handleSubmit} disabled={!name.trim() || loading} className="gap-2 px-6 text-white shadow-md hover:shadow-lg transition-all duration-300" style={{ background: 'hsl(346, 77%, 50%)', borderRadius: '0.625rem' }}>
                          {loading ? <FiRefreshCw className="w-4 h-4 animate-spin" /> : <FiSend className="w-4 h-4" />}
                          Greet Me
                        </Button>
                      </div>
                    </div>
                    {mood === '__custom__' && (
                      <div className="mt-3">
                        <Input placeholder="Describe how you're feeling..." value={customMood} onChange={(e) => setCustomMood(e.target.value)} className="bg-background/60 border-border" style={{ borderRadius: '0.625rem' }} />
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Greeting Display */}
                <Card className="border-border shadow-lg overflow-hidden" style={{ background: 'hsl(350, 30%, 96% / 0.75)', backdropFilter: 'blur(16px)', borderRadius: '0.875rem' }}>
                  {loading && !displayGreeting ? (
                    <LoadingState />
                  ) : error ? (
                    <ErrorState error={error} onRetry={handleRetry} />
                  ) : displayGreeting ? (
                    <GreetingCard entry={displayGreeting} onRefresh={handleRefresh} isRefreshing={refreshing} />
                  ) : (
                    <EmptyState />
                  )}
                </Card>

                {/* Greet Me Again / Clear */}
                {currentGreeting && !showSample && (
                  <div className="flex justify-center gap-3">
                    <Button variant="outline" onClick={() => { setName(''); setMood(''); setCustomMood(''); setCurrentGreeting(null); setError(null) }} className="text-sm border-border hover:bg-secondary" style={{ borderRadius: '0.625rem' }}>
                      Clear & Start Fresh
                    </Button>
                    <Button onClick={handleSubmit} disabled={!name.trim() || loading} className="text-sm text-white gap-2 shadow-md" style={{ background: 'hsl(346, 77%, 50%)', borderRadius: '0.625rem' }}>
                      {loading ? <FiRefreshCw className="w-4 h-4 animate-spin" /> : <HiHandRaised className="w-4 h-4" />}
                      Greet Me Again
                    </Button>
                  </div>
                )}
              </div>
            </div>

            {/* Agent Activity Panel */}
            {showActivityPanel && (
              <div className="w-80 border-l border-border flex-shrink-0 overflow-hidden">
                <AgentActivityPanel
                  isConnected={agentEvents.isConnected}
                  events={agentEvents.events}
                  thinkingEvents={agentEvents.thinkingEvents}
                  lastThinkingMessage={agentEvents.lastThinkingMessage}
                  activeAgentId={agentEvents.activeAgentId}
                  activeAgentName={agentEvents.activeAgentName}
                  isProcessing={agentEvents.isProcessing}
                  className="h-full rounded-none border-0"
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
