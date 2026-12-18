'use client'
import { useEffect, useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'

const spinStyle = typeof document !== 'undefined' && !document.getElementById('nora-spin') ? (() => { const s = document.createElement('style'); s.id = 'nora-spin'; s.textContent = '@keyframes spin { to { transform: rotate(360deg) } }'; document.head.appendChild(s); return true })() : true

const renderMarkdown = (text) => {
  if (!text) return text
  const lines = text.split('\n')
  const elements = []
  let i = 0
  for (const line of lines) {
    const key = i++
    if (line.trim() === '') { elements.push(<div key={key} style={{ height: '0.4rem' }} />); continue }
    if (line.startsWith('- ') || line.startsWith('* ')) {
      const bullet = line.slice(2).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>')
      elements.push(<div key={key} style={{ display: 'flex', gap: '0.5rem', paddingLeft: '0.25rem' }}><span style={{ color: '#c9a84c', flexShrink: 0 }}>•</span><span dangerouslySetInnerHTML={{ __html: bullet }} /></div>)
      continue
    }
    const formatted = line.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>')
    if (line.startsWith('### ')) {
      elements.push(<div key={key} style={{ fontWeight: 600, fontSize: '0.8rem', marginTop: '0.3rem', color: '#3a3530' }} dangerouslySetInnerHTML={{ __html: formatted.slice(4) }} />)
    } else if (line.startsWith('## ')) {
      elements.push(<div key={key} style={{ fontWeight: 600, fontSize: '0.85rem', marginTop: '0.4rem', color: '#0f0e0d' }} dangerouslySetInnerHTML={{ __html: formatted.slice(3) }} />)
    } else if (line.startsWith('# ')) {
      elements.push(<div key={key} style={{ fontWeight: 600, fontSize: '0.9rem', marginTop: '0.5rem', color: '#0f0e0d' }} dangerouslySetInnerHTML={{ __html: formatted.slice(2) }} />)
    } else if (line.startsWith('---') || line.startsWith('—Nora') || line.startsWith('— Nora')) {
      elements.push(<div key={key} style={{ borderTop: '1px solid #e8e2d9', marginTop: '0.4rem', paddingTop: '0.4rem', fontSize: '0.75rem', color: '#8a8070', fontStyle: 'italic' }}>{line.startsWith('---') ? '' : line}</div>)
    } else {
      elements.push(<div key={key} dangerouslySetInnerHTML={{ __html: formatted }} />)
    }
  }
  return elements
}

const getTotalExpenses = (report) => {
  return getMetric(report, 'Total Expenses') + getMetric(report, 'Total Cost of Goods Sold')
}

const getMetric = (report, label) => {
  try {
    const rows = report?.Rows?.Row || []
    for (const row of rows) {
      if (row?.Summary?.ColData?.[0]?.value === label) {
        return parseFloat(row.Summary.ColData[1]?.value || 0)
      }
    }
  } catch { return 0 }
  return 0
}

const fmt = (val) => {
  const abs = Math.abs(val)
  const str = abs.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })


  return (val < 0 ? '-$' : '$') + str
}

const fmtK = (val) => {
  if (Math.abs(val) >= 1000) return (val < 0 ? '-$' : '$') + Math.round(Math.abs(val) / 1000) + 'k'
  return fmt(val)
}

const statusColor = (status) => {
  const s = (status || '').toLowerCase()
  if (s.includes('complete')) return { bg: '#e8f0e8', color: '#4a6741' }
  if (s.includes('in progress')) return { bg: '#e8f0f8', color: '#3d5a6e' }
  if (s.includes('planning')) return { bg: '#f0f0e8', color: '#6a6a40' }
  return { bg: '#f5f1ea', color: '#8a8070' }
}

const priorityColor = (priority) => {
  const p = (priority || '').toLowerCase()
  if (p === 'high') return { bg: '#fde8e8', color: '#b85c38' }
  if (p === 'medium') return { bg: '#fdf3e0', color: '#9a6a20' }
  if (p === 'low') return { bg: '#e8f0e8', color: '#4a6741' }
  return { bg: '#f5f1ea', color: '#8a8070' }
}

const updateTask = async (id, companyKey, rowIndex, field, value) => {
  const res = await fetch('/api/tasks/update', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, companyKey, rowIndex, field, value }),
  })
  return res.json()
}

const priorityOrder = { 'urgent': 0, 'high': 1, 'medium': 2, 'low': 3, '': 4 }

const shortName = (name) => {
  if (name.includes('Xtract')) return 'Xtract'
  if (name.includes('Bug')) return 'Bug Control'
  if (name.includes('Lush')) return 'Lush Green'
  return name
}

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div style={{ background: 'white', border: 'none', borderRadius: '12px', boxShadow: '0 2px 12px rgba(0,0,0,0.06)', padding: '0.75rem 1rem', fontSize: '0.8rem' }}>
        <div style={{ fontWeight: '600', marginBottom: '0.4rem' }}>{label}</div>
        {payload.map((p, i) => (
          <div key={i} style={{ color: p.color }}>{p.name}: {fmtK(p.value)}</div>
        ))}
      </div>
    )
  }
  return null
}

const inputStyle = {
  width: '100%',
  padding: '0.5rem 0.75rem',
  borderRadius: '4px',
  border: '1px solid #e0d8cc',
  fontSize: '0.85rem',
  background: 'white',
  color: '#1a1814',
  boxSizing: 'border-box',
}

const labelStyle = {
  fontSize: '0.75rem',
  color: '#8a8070',
  textTransform: 'uppercase',
  letterSpacing: '0.06em',
  marginBottom: '0.3rem',
  display: 'block',
}

const useIsMobile = () => {
  const [isMobile, setIsMobile] = useState(false)
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {})
    }
  }, [])

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 900)
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])
  return isMobile
}

export default function Home() {

  const NavIcon = ({ id, active }) => {
    const base = active ? '#c9a84c' : '#6b6560'
    const accent = active ? '#ffffff' : '#3a3530'
    const s = { display: 'block' }
    if (id === 'goals') return (
      <svg width="18" height="18" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="6.5" stroke={active ? '#c9a84c' : '#8a8070'} strokeWidth="1.5" fill="none"/><circle cx="8" cy="8" r="3.5" stroke={active ? '#c9a84c' : '#8a8070'} strokeWidth="1.5" fill="none"/><circle cx="8" cy="8" r="1" fill={active ? '#c9a84c' : '#8a8070'}/></svg>
    )
    if (id === 'home') return (
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" style={s}>
        <path d="M2 9L9 2L16 9" stroke={base} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M4 7.5V15C4 15.5 4.3 16 5 16H7.5V12C7.5 11.5 7.8 11 8.5 11H9.5C10.2 11 10.5 11.5 10.5 12V16H13C13.7 16 14 15.5 14 15V7.5" stroke={base} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    )
    if (id === 'financials') return (
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" style={s}>
        <rect x="1" y="9" width="4" height="8" rx="1" fill={base} opacity="0.7"/>
        <rect x="7" y="5" width="4" height="12" rx="1" fill={base}/>
        <rect x="13" y="1" width="4" height="16" rx="1" fill={accent} opacity="0.9"/>
        <path d="M2 7 L9 3 L16 1" stroke={accent} strokeWidth="1.5" strokeLinecap="round"/>
      </svg>
    )
    if (id === 'messages') return (
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" style={s}>
        <rect x="1" y="2" width="16" height="11" rx="2.5" fill={base} opacity="0.8"/>
        <path d="M4 14 L3 17 L8 14" fill={accent}/>
        <rect x="4" y="6" width="5" height="1.5" rx="0.75" fill={accent} opacity="0.9"/>
        <rect x="4" y="9" width="8" height="1.5" rx="0.75" fill={accent} opacity="0.6"/>
      </svg>
    )
    if (id === 'calendar') return (
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" style={s}>
        <rect x="1" y="3" width="16" height="14" rx="2" fill={base} opacity="0.7"/>
        <rect x="1" y="3" width="16" height="5" rx="2" fill={base}/>
        <rect x="5" y="1" width="2" height="4" rx="1" fill={accent}/>
        <rect x="11" y="1" width="2" height="4" rx="1" fill={accent}/>
        <rect x="4" y="11" width="2.5" height="2.5" rx="0.5" fill={accent} opacity="0.8"/>
        <rect x="7.75" y="11" width="2.5" height="2.5" rx="0.5" fill={accent} opacity="0.5"/>
        <rect x="11.5" y="11" width="2.5" height="2.5" rx="0.5" fill={accent} opacity="0.3"/>
      </svg>
    )
    if (id === 'notes') return (
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" style={s}>
        <rect x="2" y="1" width="12" height="16" rx="2" fill={base} opacity="0.7"/>
        <rect x="5" y="1" width="12" height="16" rx="2" fill={base}/>
        <rect x="7.5" y="5" width="7" height="1.5" rx="0.75" fill={accent} opacity="0.9"/>
        <rect x="7.5" y="8.5" width="5" height="1.5" rx="0.75" fill={accent} opacity="0.6"/>
        <rect x="7.5" y="12" width="6" height="1.5" rx="0.75" fill={accent} opacity="0.4"/>
        <rect x="3" y="5" width="2.5" height="9" rx="1" fill={accent} opacity="0.3"/>
      </svg>
    )
    if (id === 'tasks') return (
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" style={s}>
        <rect x="1" y="1" width="16" height="16" rx="3" fill={base} opacity="0.6"/>
        <rect x="1" y="1" width="16" height="6" rx="3" fill={base}/>
        <path d="M5 5 L7.5 7.5 L12 3" stroke={accent} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
        <rect x="4" y="11" width="10" height="1.5" rx="0.75" fill={accent} opacity="0.7"/>
        <rect x="4" y="14" width="7" height="1.5" rx="0.75" fill={accent} opacity="0.4"/>
      </svg>
    )
    if (id === 'projects') return (
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" style={s}>
        <rect x="1" y="1" width="7.5" height="7.5" rx="2" fill={base}/>
        <rect x="9.5" y="1" width="7.5" height="7.5" rx="2" fill={base} opacity="0.5"/>
        <rect x="1" y="9.5" width="7.5" height="7.5" rx="2" fill={base} opacity="0.5"/>
        <rect x="9.5" y="9.5" width="7.5" height="7.5" rx="2" fill={accent} opacity="0.8"/>
        <path d="M11.5 13.5 L13 15 L16 11.5" stroke={base} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    )
    if (id === 'team') return (
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" style={s}>
        <circle cx="6.5" cy="5.5" r="3.5" fill={base}/>
        <path d="M1 16 C1 12.5 3.5 10 6.5 10 C9.5 10 12 12.5 12 16" fill={base} opacity="0.7"/>
        <circle cx="13" cy="6" r="2.5" fill={accent} opacity="0.8"/>
        <path d="M11 16 C11 13.5 12 11.5 13 11.5 C15 11.5 17 13.5 17 16" fill={accent} opacity="0.6"/>
      </svg>
    )
    if (id === 'settings') return (
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" style={s}>
        <circle cx="9" cy="9" r="3" fill={accent} opacity="0.9"/>
        <path d="M9 1.5 L9 4M9 14 L9 16.5M1.5 9 L4 9M14 9 L16.5 9M3.7 3.7 L5.5 5.5M12.5 12.5 L14.3 14.3M14.3 3.7 L12.5 5.5M5.5 12.5 L3.7 14.3" stroke={base} strokeWidth="1.8" strokeLinecap="round"/>
        <circle cx="9" cy="9" r="5.5" stroke={base} strokeWidth="1.5" fill="none" opacity="0.5"/>
      </svg>
    )
    return null
  }

  const [authed, setAuthed] = useState(false)
  const [sessionChecked, setSessionChecked] = useState(false)
  const [currentUser, setCurrentUser] = useState(null)
  const [loginUsername, setLoginUsername] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [loginError, setLoginError] = useState('')
  const [loginLoading, setLoginLoading] = useState(false)
  const [showForgotPassword, setShowForgotPassword] = useState(false)
  const [forgotEmail, setForgotEmail] = useState('')
  const [forgotStatus, setForgotStatus] = useState('')
  const isMobile = useIsMobile()
  const [page, setPage] = useState('home')
  const [data, setData] = useState([])
  const [tasks, setTasks] = useState([])
  const [loadingFinancials, setLoadingFinancials] = useState(true)
  const [agingData, setAgingData] = useState(null)
  const [bankingData, setBankingData] = useState([])
  const [loadingBanking, setLoadingBanking] = useState(true)
  const [hiddenBankAccounts, setHiddenBankAccounts] = useState([])
  const [financialsTab, setFinancialsTab] = useState('overview')
  const [showManageAccounts, setShowManageAccounts] = useState(false)
  const [expenseTrends, setExpenseTrends] = useState(null)
  const [expenseTrendCompany, setExpenseTrendCompany] = useState('xtract')
  const [goals, setGoals] = useState({})
  const [editingGoals, setEditingGoals] = useState(false)
  const [goalDrafts, setGoalDrafts] = useState({})
  const [loadingTasks, setLoadingTasks] = useState(true)
  const [filterCompany, setFilterCompany] = useState('all')
  const [projectsView, setProjectsView] = useState('list')
  const [showNotifications, setShowNotifications] = useState(false)
  const [dismissedNotifications, setDismissedNotifications] = useState([])
  const [notifTab, setNotifTab] = useState('projects')
  const [filterStatus, setFilterStatus] = useState('In Progress')
  const [filterLead, setFilterLead] = useState('all')
  const [saving, setSaving] = useState({})
  const [showModal, setShowModal] = useState(false)
  const [expandedTask, setExpandedTask] = useState(null)
  const [commentPanel, setCommentPanel] = useState(false)
  const [activeCommentProject, setActiveCommentProject] = useState(null)
  const [projectAttachments, setProjectAttachments] = useState([])
  const [subtasks, setSubtasks] = useState({})
  const [newSubtaskText, setNewSubtaskText] = useState('')
  const [uploadingProjectFile, setUploadingProjectFile] = useState(false)
  const [comments, setComments] = useState([])
  const [projectCommentText, setProjectCommentText] = useState('')
  const [commentLoading, setCommentLoading] = useState(false)
  const [mentionNotifications, setMentionNotifications] = useState([])
  const [mentionQuery, setMentionQuery] = useState('')
  const [showMentionDropdown, setShowMentionDropdown] = useState(false)
  const [mentionStartPos, setMentionStartPos] = useState(null)
  const [mentionIndex, setMentionIndex] = useState(0)
  const [showEmojiFor, setShowEmojiFor] = useState(null)
  const [newTask, setNewTask] = useState({ companyKey: '', name: '', lead: '', status: '', priority: '', dueDate: '', teamMembers: '', notes: '' })
  const [creating, setCreating] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [employees, setEmployees] = useState([])
  const [lightTasks, setLightTasks] = useState([])
  const [showLightTaskModal, setShowLightTaskModal] = useState(false)
  const [quickAddOpen, setQuickAddOpen] = useState(false)
  const [editingLightTask, setEditingLightTask] = useState(null)
  const [lightTaskForm, setLightTaskForm] = useState({ name: '', assignedTo: '', dueDate: '', priority: 'Medium', company: '', status: 'Not Started', notes: '', recurrence: 'none' })
  const [lightTaskFilter, setLightTaskFilter] = useState('all')
  const [userList, setUserList] = useState([])
  const [conversations, setConversations] = useState([])
  const [activeConvo, setActiveConvo] = useState(null)
  const [convoMessages, setConvoMessages] = useState([])
  const [messageText, setMessageText] = useState('')
  const [showNewConvo, setShowNewConvo] = useState(false)
  const [newConvoName, setNewConvoName] = useState('')
  const [newConvoMembers, setNewConvoMembers] = useState([])
  const [newConvoType, setNewConvoType] = useState('dm')
  const [unreadMessages, setUnreadMessages] = useState(0)
  const [calendarDate, setCalendarDate] = useState(new Date())
  const [calendarSelected, setCalendarSelected] = useState(null)
  const [calendarEvents, setCalendarEvents] = useState([])
  const [showCalendarModal, setShowCalendarModal] = useState(false)
  const [calendarForm, setCalendarForm] = useState({ title: '', date: '', time: '', company: '', notes: '', assignedTo: '' })
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [newUserForm, setNewUserForm] = useState({ name: '', username: '', password: '', email: '', role: 'member' })
  const isGuest = currentUser?.role === 'guest'
  const [notifPrefs, setNotifPrefs] = useState({ dueSoon: true, overdue: true, newComment: true, assigned: true })
  const [notifPrefsSaved, setNotifPrefsSaved] = useState(false)
  const [aiOpen, setAiOpen] = useState(false)
  const [aiMessages, setAiMessages] = useState([{ role: 'assistant', content: "Hi! I'm Nora, your Nectera AI assistant. Ask me anything about your financials, projects, tasks, or team." }])
  const [noraMemories, setNoraMemories] = useState([])
  const [showMemoryPanel, setShowMemoryPanel] = useState(false)
  const [theme, setTheme] = useState('light')

  useEffect(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem('nectera-theme') : null
    if (saved) { setTheme(saved); document.documentElement.setAttribute('data-theme', saved) }
  }, [])

  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light'
    setTheme(next)
    document.documentElement.setAttribute('data-theme', next)
    localStorage.setItem('nectera-theme', next)
  }
  const [aiInput, setAiInput] = useState('')
  const [isListening, setIsListening] = useState(false)
  const [noraExpanded, setNoraExpanded] = useState(false)
  const [aiLoading, setAiLoading] = useState(false)
  const [editingUser, setEditingUser] = useState(null)
  const [editUserForm, setEditUserForm] = useState({ name: '', email: '', role: 'member' })
  const [resetPasswordUser, setResetPasswordUser] = useState(null)
  const [newPassword, setNewPassword] = useState('')
  const [userMgmtError, setUserMgmtError] = useState('')
  const [userMgmtSuccess, setUserMgmtSuccess] = useState('')
  const [notes, setNotes] = useState({})
  const [selectedNoteCompany, setSelectedNoteCompany] = useState('Nectera Holdings')
  const [selectedNoteId, setSelectedNoteId] = useState(null)
  const [noteEditContent, setNoteEditContent] = useState('')
  const [noteEditTitle, setNoteEditTitle] = useState('')
  const [showTagMenu, setShowTagMenu] = useState(false)
  const [commenterName, setCommenterName] = useState(() => { try { return localStorage.getItem('commenterName') || '' } catch { return '' } })

  const [notifySending, setNotifySending] = useState(false)
  const [uploadingFile, setUploadingFile] = useState(false)
  const [notifySuccess, setNotifySuccess] = useState(null)


  const [showEmployeeModal, setShowEmployeeModal] = useState(false)
  const [editingEmployee, setEditingEmployee] = useState(null)
  const [employeeForm, setEmployeeForm] = useState({ name: '', role: '', company: '', phone: '', email: '', photo: '', department: '', startDate: '', notes: '' })
  const [drilldown, setDrilldown] = useState(null)
  const [reportModal, setReportModal] = useState(null)
  const [reportData, setReportData] = useState(null)
  const [loadingReport, setLoadingReport] = useState(false)
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear().toString())
  const [period, setPeriod] = useState('monthly')
  const [drilldownData, setDrilldownData] = useState(null)
  const [drilldownCashflow, setDrilldownCashflow] = useState(null)
  const [loadingDrilldown, setLoadingDrilldown] = useState(false)

  useEffect(() => {
    const original = window.fetch.bind(window)
    window.fetch = async (...args) => {
      const res = await original(...args)
      try {
        const input = args[0]
        const raw = typeof input === 'string' ? input : (input?.url || '')
        const path = raw.startsWith('http') ? new URL(raw).pathname : raw.split('?')[0]
        const publicPaths = ['/api/login', '/api/logout', '/api/auth/forgot-password', '/api/auth/reset-password']
        if (res.status === 401 && path.startsWith('/api/') && !publicPaths.includes(path)) {
          setAuthed(false)
          setCurrentUser(null)
          setSessionChecked(true)
          try { localStorage.removeItem('currentUser') } catch {}
        }
      } catch {}
      return res
    }
    return () => { window.fetch = original }
  }, [])

  useEffect(() => {
    let cancelled = false
    fetch('/api/session', { credentials: 'same-origin' })
      .then(async (res) => {
        if (!res.ok) throw new Error('unauthorized')
        return res.json()
      })
      .then((data) => {
        if (cancelled) return
        if (data?.user) {
          setCurrentUser(data.user)
          setAuthed(true)
        } else {
          setCurrentUser(null)
          setAuthed(false)
        }
      })
      .catch(() => {
        if (cancelled) return
        setCurrentUser(null)
        setAuthed(false)
        try { localStorage.removeItem('currentUser') } catch {}
      })
      .finally(() => {
        if (!cancelled) setSessionChecked(true)
      })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {})
    }
  }, [])

  useEffect(() => {
    if (!authed) return
    fetch('/api/notes').then(r => r.json()).then(data => setNotes(data)).catch(() => {})
    fetch('/api/team').then(r => r.json()).then(data => setEmployees(data)).catch(() => {})
    fetch('/api/lighttasks').then(r => r.json()).then(data => setLightTasks(data)).catch(() => {})
    fetch('/api/calendar').then(r => r.json()).then(d => setCalendarEvents(Array.isArray(d) ? d : d.events || [])).catch(() => {})
    fetch('/api/users?action=list').then(r => r.ok ? r.json() : []).then(data => setUserList(Array.isArray(data) ? data : [])).catch(() => {})
    if (currentUser) {
      fetch('/api/messages?action=conversations&userId=' + currentUser.id).then(r => r.json()).then(setConversations).catch(() => {})
      fetch('/api/notifications?action=prefs&userId=' + currentUser.id).then(r => r.json()).then(setNotifPrefs).catch(() => {})
      fetch('/api/messages?action=unread&userId=' + currentUser.id).then(r => r.json()).then(d => setUnreadMessages(d.unread || 0)).catch(() => {})
      fetch('/api/mentions?userId=' + currentUser.id).then(r => r.json()).then(setMentionNotifications).catch(() => {})
    }
  }, [authed])

  // Auto-refresh messages every 5 seconds
  useEffect(() => {
    if (!authed || !currentUser) return
    const interval = setInterval(() => {
      fetch('/api/messages?action=conversations&userId=' + currentUser.id).then(r => r.json()).then(setConversations).catch(() => {})
      fetch('/api/notifications?action=prefs&userId=' + currentUser.id).then(r => r.json()).then(setNotifPrefs).catch(() => {})
      fetch('/api/messages?action=unread&userId=' + currentUser.id).then(r => r.json()).then(d => setUnreadMessages(d.unread || 0)).catch(() => {})
      fetch('/api/mentions?userId=' + currentUser.id).then(r => r.json()).then(setMentionNotifications).catch(() => {})
      if (activeConvo) {
        fetch('/api/messages?action=messages&convoId=' + activeConvo.id).then(r => r.json()).then(setConvoMessages).catch(() => {})
      }
    }, 5000)
    return () => clearInterval(interval)
  }, [authed, currentUser, activeConvo])

  useEffect(() => {
    if (!authed) return
    setLoadingFinancials(true)
    fetch('/api/qb/financials?year=' + selectedYear)
      .then(function(res) { return res.json() })
      .then(function(d) { setData(d); setLoadingFinancials(false) })
      .catch(function() { setLoadingFinancials(false) })
    fetch('/api/goals').then(function(r) { return r.json() }).then(function(g) { setGoals(g) }).catch(function() {})
    const companies = ['xtract', 'bcs', 'lush']
    Promise.all(companies.map(function(c) { return Promise.all([
      fetch('/api/qb/report?company=' + c + '&type=ar&year=' + selectedYear).then(function(r) { return r.json() }),
      fetch('/api/qb/report?company=' + c + '&type=ap&year=' + selectedYear).then(function(r) { return r.json() }),
    ]) })).then(function(results) {
      var names = { xtract: 'Xtract', bcs: 'BCS', lush: 'Lush' }
      setAgingData(companies.map(function(c, idx) { return { key: c, name: names[c], ar: results[idx][0], ap: results[idx][1] } }))
    }).catch(function() {})
    fetch('/api/tasks?company=all')
      .then(res => res.json())
      .then(d => { setTasks(d.tasks || []); setLoadingTasks(false); loadAllSubtasks(d.tasks || []) })
      .catch(() => setLoadingTasks(false))
    setLoadingBanking(true)
    fetch('/api/qb/banking')
      .then(r => r.json())
      .then(d => { setBankingData(d); setLoadingBanking(false) })
      .catch(() => setLoadingBanking(false))
  }, [authed, selectedYear])

  const handleEdit = async (task, field, value) => {
    const globalIndex = tasks.indexOf(task)
    setSaving(s => ({ ...s, [`${globalIndex}-${field}`]: true }))
    const newTasks = [...tasks]
    newTasks[globalIndex] = { ...task, [field]: value }
    setTasks(newTasks)
    await updateTask(task.id, task.companyKey, task.rowIndex, field, value)
    setSaving(s => ({ ...s, [`${globalIndex}-${field}`]: false }))
  }

  const handleCreate = async () => {
    if (!newTask.name || !newTask.companyKey) return
    setCreating(true)
    try {
      const res = await fetch('/api/tasks/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newTask),
      })
      const result = await res.json()
      if (result.success) {
        const companyNames = { nectera: 'Nectera Holdings', xtract: 'Xtract Environmental Services', bcs: 'Bug Control Specialist', lush: 'Lush Green Landscapes' }
        setTasks(t => [...t, { ...newTask, id: result.task?.id, company: companyNames[newTask.companyKey] }])

        // Notify the project lead
        if (newTask.lead) {
          const leadUser = userList.find(u => u.name.toLowerCase() === newTask.lead.toLowerCase())
          if (leadUser && leadUser.id !== currentUser?.id) {
            const companyLabel = companyNames[newTask.companyKey] || newTask.companyKey
            // In-app notification
            fetch('/api/mentions', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'create',
                mentionedUserId: leadUser.id,
                mentionedByName: currentUser?.name || 'Someone',
                mentionedById: currentUser?.id,
                projectName: `Task: ${newTask.name}`,
                projectId: newTask.companyKey,
                commentText: `You've been assigned as project lead for "${newTask.name}" at ${companyLabel}`
              })
            })
            // Email notification
            if (leadUser.email) {
              fetch('/api/notifications', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  action: 'send',
                  trigger: 'assigned',
                  toEmail: leadUser.email,
                  toName: leadUser.name,
                  toUserId: leadUser.id,
                  subject: `You've been assigned as lead on "${newTask.name}"`,
                  title: 'New Project Assignment',
                  body: `<strong>${currentUser?.name || 'Someone'}</strong> assigned you as project lead for <strong>${newTask.name}</strong> at <strong>${companyLabel}</strong>.${newTask.notes ? `<br><br>Notes: <em>"${newTask.notes}"</em>` : ''}`,
                  actionUrl: 'https://necteraholdings.com',
                  actionLabel: 'View Task'
                })
              })
            }
          }
        }

        setNewTask({ companyKey: '', name: '', lead: '', status: '', priority: '', dueDate: '', teamMembers: '', notes: '' })
        setShowModal(false)
      } else {
        alert('Failed to create task: ' + (result.error || 'Unknown error'))
      }
    } catch (err) {
      console.error('Task creation error:', err)
      alert('Failed to create task. Please try again.')
    }
    setCreating(false)
  }

  const handleDelete = async (task) => {
    const res = await fetch('/api/tasks/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: task.id, companyKey: task.companyKey, rowIndex: task.rowIndex }),
    })
    const result = await res.json()
    if (result.success) {
      setTasks(t => t.filter(t2 => t2 !== task))
      setConfirmDelete(null)
    }
  }

  const addComment = (company, noteId) => {
    if (!projectCommentText.trim()) return
    const updated = { ...notes }
    const name = (currentUser ? currentUser.name : commenterName.trim()) || 'Anonymous'
    try { localStorage.setItem('commenterName', name) } catch {}
    const now = new Date()
    const dateStr = now.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ' at ' + now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
    const comment = { id: Date.now(), author: name, text: commentText.trim(), date: dateStr }
    updated[company] = (updated[company] || []).map(n => n.id === noteId ? { ...n, comments: [...(n.comments || []), comment] } : n)
    setNotes(updated)
    setProjectCommentText('')
    fetch('/api/notes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ company, notes: updated[company] }) }).catch(() => {})
  }

  const deleteComment = (company, noteId, commentId) => {
    const updated = { ...notes }
    updated[company] = (updated[company] || []).map(n => n.id === noteId ? { ...n, comments: (n.comments || []).filter(c => c.id !== commentId) } : n)
    setNotes(updated)
    try { localStorage.setItem('companyNotes', JSON.stringify(updated)) } catch {}
  }

  

  

  const uploadFile = async (company, noteId, file) => {
    setUploadingFile(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const res = await fetch('/api/upload', { method: 'POST', body: formData })
      const data = await res.json()
      if (data.url) {
        const attachment = { url: data.url, name: data.name, size: data.size, type: data.type, uploadedAt: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) }
        const updated = { ...notes }
        updated[company] = (updated[company] || []).map(n => n.id === noteId ? { ...n, attachments: [...(n.attachments || []), attachment] } : n)
        setNotes(updated)
        fetch('/api/notes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ company, notes: updated[company] }) }).catch(() => {})
      }
    } catch (err) {
      console.error('Upload failed', err)
    }
    setUploadingFile(false)
  }

  const removeAttachment = async (company, noteId, url) => {
    await fetch('/api/upload', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url }) })
    const updated = { ...notes }
    updated[company] = (updated[company] || []).map(n => n.id === noteId ? { ...n, attachments: (n.attachments || []).filter(a => a.url !== url) } : n)
    setNotes(updated)
    fetch('/api/notes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ company, notes: updated[company] }) }).catch(() => {})
  }

  const loadProjectAttachments = async (projectId) => {
    try {
      const res = await fetch('/api/project-attachments?projectId=' + encodeURIComponent(projectId))
      const data = await res.json()
      setProjectAttachments(data.attachments || [])
    } catch(e) { setProjectAttachments([]) }
  }

  const uploadProjectFile = async (projectId, file) => {
    setUploadingProjectFile(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const res = await fetch('/api/upload', { method: 'POST', body: formData })
      const data = await res.json()
      if (data.url) {
        const attachment = { url: data.url, name: data.name, size: data.size, type: data.type, uploadedAt: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), uploadedBy: currentUser?.name || 'Unknown' }
        const updated = [...projectAttachments, attachment]
        setProjectAttachments(updated)
        await fetch('/api/project-attachments', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ projectId, attachments: updated }) })
      }
    } catch(e) { console.error('Upload error:', e) }
    setUploadingProjectFile(false)
  }

  const removeProjectAttachment = async (projectId, url) => {
    try {
      await fetch('/api/upload', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url }) })
      const updated = projectAttachments.filter(a => a.url !== url)
      setProjectAttachments(updated)
      await fetch('/api/project-attachments', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ projectId, attachments: updated }) })
    } catch(e) { console.error('Delete error:', e) }
  }

  const saveNote = (company, id, title, content_text) => {
    const updated = { ...notes }
    if (!updated[company]) updated[company] = []
    const now = new Date()
    const dateStr = now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    updated[company] = updated[company].map(n => n.id === id ? { ...n, title: title || 'Untitled', content: content_text, date: dateStr } : n)
    setNotes(updated)
    fetch('/api/notes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ company, notes: updated[company] }) }).catch(() => {})
  }

  const deleteNote = (company, id) => {
    const updated = { ...notes, [company]: (notes[company] || []).filter(n => n.id !== id) }
    setNotes(updated)
    setSelectedNoteId(null)
    setNoteEditContent('')
    setNoteEditTitle('')
    fetch('/api/notes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ company, notes: updated[company] }) }).catch(() => {})
  }

  const togglePinNote = (company, id) => {
    const updated = { ...notes, [company]: (notes[company] || []).map(n => n.id === id ? { ...n, pinned: !n.pinned } : n) }
    setNotes(updated)
    fetch('/api/notes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ company, notes: updated[company] }) }).catch(() => {})
  }

  const currentNotes = (notes[selectedNoteCompany] || []).slice().sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0))
  const selectedNote = currentNotes.find(n => n.id === selectedNoteId) || null

  const saveLightTask = (task) => {
    let updated
    if (editingLightTask !== null) {
      updated = lightTasks.map((t, i) => i === editingLightTask ? task : t)
    } else {
      updated = [...lightTasks, { ...task, createdDate: new Date().toISOString().split('T')[0] }]
    }
    setLightTasks(updated)
    fetch('/api/lighttasks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tasks: updated }) }).catch(() => {})
    setShowLightTaskModal(false)
    setEditingLightTask(null)
    setLightTaskForm({ name: '', assignedTo: '', dueDate: '', priority: 'Medium', company: '', status: 'Not Started', notes: '', recurrence: 'none' })
  }

  const deleteLightTask = (idx) => {
    const updated = lightTasks.filter((_, i) => i !== idx)
    setLightTasks(updated)
    try { localStorage.setItem('lightTasks', JSON.stringify(updated)) } catch {}
  }

  

    const saveEmployee = (emp) => {
    let updated
    if (editingEmployee !== null) {
      updated = employees.map((e, i) => i === editingEmployee ? emp : e)
    } else {
      updated = [...employees, emp]
    }
    setEmployees(updated)
    fetch('/api/team', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ employees: updated }) }).catch(() => {})
    setShowEmployeeModal(false)
    setEditingEmployee(null)
    setEmployeeForm({ name: '', role: '', company: '', phone: '', email: '', photo: '', department: '', startDate: '', notes: '' })
  }

  const deleteEmployee = (idx) => {
    const updated = employees.filter((_, i) => i !== idx)
    setEmployees(updated)
    fetch('/api/team', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ employees: updated }) }).catch(() => {})
  }

  const loadConversations = async () => {
    if (!currentUser) return
    const res = await fetch('/api/messages?action=conversations&userId=' + currentUser.id)
    const data = await res.json()
    setConversations(data)
  }

  const loadMessages = async (convoId) => {
    const res = await fetch('/api/messages?action=messages&convoId=' + convoId)
    const data = await res.json()
    setConvoMessages(data)
    // Mark as read
    if (currentUser) {
      await fetch('/api/messages', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'mark_read', convoId, userId: currentUser.id }) })
      loadUnread()
    }
  }

  const loadUnread = async () => {
    if (!currentUser) return
    const res = await fetch('/api/messages?action=unread&userId=' + currentUser.id)
    const data = await res.json()
    setUnreadMessages(data.unread || 0)
  }

  const sendMessage = async () => {
    if (!messageText.trim() || !activeConvo || !currentUser) return
    const text = messageText.trim()
    setMessageText('')
    await fetch('/api/messages', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'send_message', convoId: activeConvo.id, senderId: currentUser.id, senderName: currentUser.name, text }) })
    loadMessages(activeConvo.id)
    loadConversations()
  }

  const createConversation = async () => {
    if (!currentUser) return
    const members = newConvoType === 'dm' ? [currentUser.id, ...newConvoMembers] : [currentUser.id, ...newConvoMembers]
    const name = newConvoType === 'dm' ? null : newConvoName
    const res = await fetch('/api/messages', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'create_conversation', name, members, type: newConvoType, createdBy: currentUser.id }) })
    const convo = await res.json()
    await loadConversations()
    setActiveConvo(convo)
    loadMessages(convo.id)
    setShowNewConvo(false)
    setNewConvoName('')
    setNewConvoMembers([])
  }

  const exportReportPDF = async () => {
    if (!reportData) return
    const { jsPDF } = await import('jspdf')
    const { default: autoTable } = await import('jspdf-autotable')
    const isLandscape = reportData.columns && reportData.columns.length > 2
    const doc = new jsPDF({ orientation: isLandscape ? 'landscape' : 'portrait' })
    const pageWidth = doc.internal.pageSize.width

    // Header
    doc.setFillColor(15, 14, 13)
    doc.rect(0, 0, pageWidth, 28, 'F')
    doc.setTextColor(201, 168, 76)
    doc.setFontSize(16)
    doc.setFont('helvetica', 'bold')
    doc.text('Nectera Holdings', 14, 13)
    doc.setTextColor(180, 170, 150)
    doc.setFontSize(9)
    doc.setFont('helvetica', 'normal')
    doc.text(reportData.title + ' · ' + reportData.company + ' · ' + selectedYear, 14, 21)
    doc.setTextColor(120, 110, 100)
    doc.setFontSize(8)
    doc.text('Generated ' + new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }), pageWidth - 14, 21, { align: 'right' })

    const isAging = reportData.rows.some(r => r.isAging)
    let tableHead, tableBody
    const fmt = (v) => v ? '$' + parseFloat(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '-'
    if (isAging) {
      tableHead = [['Name', 'Current', '1-30', '31-60', '61-90', '91+', 'Total']]
      tableBody = reportData.rows.filter(r => !r.colHeaders).map(row => [
        row.label || '',
        fmt(row.current), fmt(row.over30), fmt(row.over60), fmt(row.over90), fmt(row.over91), fmt(row.value)
      ])
    } else {
      tableHead = [['Description', 'Amount']]
      tableBody = reportData.rows.map(row => {
        const indent = '  '.repeat(row.depth || 0)
        const val = row.value ? '$' + parseFloat(row.value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : ''
        return [indent + (row.label || ''), val]
      })
    }

    autoTable(doc, {
      startY: 35,
      head: tableHead,
      body: tableBody,
      headStyles: { fillColor: [15, 14, 13], textColor: [201, 168, 76], fontSize: 8 },
      bodyStyles: { fontSize: 7.5 },
      alternateRowStyles: { fillColor: [250, 247, 240] },
      margin: { left: 14, right: 14 },
      didParseCell: (data) => {
        if (data.section === 'body') {
          const row = reportData.rows[data.row.index]
          if (row && (row.isHeader || row.isTotal)) {
            data.cell.styles.fontStyle = 'bold'
            data.cell.styles.fillColor = row.isTotal ? [240, 236, 224] : [245, 241, 234]
          }
        }
      }
    })

    const pageHeight = doc.internal.pageSize.height
    doc.setFillColor(245, 241, 234)
    doc.rect(0, pageHeight - 12, pageWidth, 12, 'F')
    doc.setTextColor(138, 128, 112)
    doc.setFontSize(7)
    doc.text('Nectera Holdings · Confidential · necteraholdings.com', pageWidth / 2, pageHeight - 4, { align: 'center' })

    doc.save('Nectera-' + reportData.title.replace(/\s+/g, '-') + '-' + reportData.company.split(' ')[0] + '-' + selectedYear + '.pdf')
  }

  const exportFinancialsPDF = async () => {
    const { jsPDF } = await import('jspdf')
    const { default: autoTable } = await import('jspdf-autotable')
    const doc = new jsPDF()

    // Header
    doc.setFillColor(15, 14, 13)
    doc.rect(0, 0, 210, 28, 'F')
    doc.setTextColor(201, 168, 76)
    doc.setFontSize(16)
    doc.setFont('helvetica', 'bold')
    doc.text('Nectera Holdings', 14, 13)
    doc.setTextColor(180, 170, 150)
    doc.setFontSize(9)
    doc.setFont('helvetica', 'normal')
    doc.text('Portfolio Financial Summary · ' + selectedYear, 14, 21)

    // Date
    doc.setTextColor(120, 110, 100)
    doc.setFontSize(8)
    doc.text('Generated ' + new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }), 196, 21, { align: 'right' })

    // Consolidated section
    doc.setTextColor(15, 14, 13)
    doc.setFontSize(11)
    doc.setFont('helvetica', 'bold')
    doc.text('Consolidated', 14, 40)

    const getM = (report, name) => {
      if (!report?.Rows?.Row) return 0
      const find = (rows) => {
        for (const row of rows) {
          if (row.Summary?.ColData?.[0]?.value === name) return parseFloat(row.Summary.ColData[1]?.value || 0)
          if (row.Rows?.Row) { const r = find(row.Rows.Row); if (r !== null) return r }
        }
        return null
      }
      return find(report.Rows.Row) || 0
    }
    const totalRevenue = data.reduce((s, f) => s + getM(f.report, 'Total Income'), 0)
    const totalExpenses = data.reduce((s, f) => s + getM(f.report, 'Total Expenses') + getM(f.report, 'Cost of Goods Sold'), 0)
    const totalNet = totalRevenue - totalExpenses
    const totalMargin = totalRevenue ? ((totalNet / totalRevenue) * 100).toFixed(1) : '0.0'

    const pdfCOGS = data.reduce((s, f) => s + getM(f.report, 'Total Cost of Goods Sold'), 0)
    const pdfGrossProfit = totalRevenue - pdfCOGS
    const pdfDepreciation = data.reduce((s, f) => s + getM(f.report, 'Depreciation'), 0)
    const pdfInterest = data.reduce((s, f) => s + getM(f.report, 'Interest Expense'), 0)
    const pdfEBITDA = totalNet + pdfInterest + pdfDepreciation
    const pdfGrossMargin = totalRevenue ? ((pdfGrossProfit / totalRevenue) * 100).toFixed(1) : '0.0'
    const pdfOpMargin = totalRevenue ? (((pdfGrossProfit - (totalExpenses - pdfCOGS)) / totalRevenue) * 100).toFixed(1) : '0.0'

    autoTable(doc, {
      startY: 44,
      head: [['Metric', 'Amount']],
      body: [
        ['Total Revenue', '$' + totalRevenue.toLocaleString()],
        ['Cost of Goods Sold', '$' + pdfCOGS.toLocaleString()],
        ['Gross Profit', '$' + pdfGrossProfit.toLocaleString()],
        ['Operating Expenses', '$' + (totalExpenses - pdfCOGS).toLocaleString()],
        ['Net Income', '$' + totalNet.toLocaleString()],
        ['EBITDA', '$' + pdfEBITDA.toLocaleString()],
        ['Gross Margin', pdfGrossMargin + '%'],
        ['Net Margin', totalMargin + '%'],
        ['Operating Margin', pdfOpMargin + '%'],
      ],
      headStyles: { fillColor: [15, 14, 13], textColor: [201, 168, 76], fontSize: 9 },
      bodyStyles: { fontSize: 9 },
      alternateRowStyles: { fillColor: [250, 247, 240] },
      margin: { left: 14, right: 14 },
    })

    // Per-company section
    const afterConsolidated = doc.lastAutoTable.finalY + 12
    doc.setFontSize(11)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(15, 14, 13)
    doc.text('By Subsidiary', 14, afterConsolidated)

    const companyRows = data.map(f => {
      const rev = getM(f.report, 'Total Income')
      const cogs = getM(f.report, 'Total Cost of Goods Sold')
      const gp = rev - cogs
      const opex = getM(f.report, 'Total Expenses')
      const net = getM(f.report, 'Net Income') || (rev - cogs - opex)
      const dep = getM(f.report, 'Depreciation')
      const intExp = getM(f.report, 'Interest Expense')
      const ebitda = net + intExp + dep
      const gpMargin = rev ? ((gp / rev) * 100).toFixed(1) + '%' : '0.0%'
      const netMargin = rev ? ((net / rev) * 100).toFixed(1) + '%' : '0.0%'
      return [f.company, '$' + Math.round(rev).toLocaleString(), '$' + Math.round(gp).toLocaleString(), '$' + Math.round(net).toLocaleString(), '$' + Math.round(ebitda).toLocaleString(), gpMargin, netMargin]
    })

    autoTable(doc, {
      startY: afterConsolidated + 4,
      head: [['Company', 'Revenue', 'Gross Profit', 'Net Income', 'EBITDA', 'Gross Margin', 'Net Margin']],
      body: companyRows,
      headStyles: { fillColor: [15, 14, 13], textColor: [201, 168, 76], fontSize: 8 },
      bodyStyles: { fontSize: 8 },
      alternateRowStyles: { fillColor: [250, 247, 240] },
      margin: { left: 14, right: 14 },
    })

    // YoY Comparison
    try {
      const priorYear = parseInt(selectedYear) - 1
      const priorRes = await fetch('/api/qb/financials?year=' + priorYear)
      const priorData = await priorRes.json()
      if (priorData && priorData.length > 0) {
        const priorRevenue = priorData.reduce((s, f) => s + getM(f.report, 'Total Income'), 0)
        const priorCOGS = priorData.reduce((s, f) => s + getM(f.report, 'Total Cost of Goods Sold'), 0)
        const priorExpenses = priorData.reduce((s, f) => s + getM(f.report, 'Total Expenses') + getM(f.report, 'Cost of Goods Sold'), 0)
        const priorNet = priorRevenue - priorExpenses
        const priorDep = priorData.reduce((s, f) => s + getM(f.report, 'Depreciation'), 0)
        const priorInt = priorData.reduce((s, f) => s + getM(f.report, 'Interest Expense'), 0)
        const priorEBITDA = priorNet + priorInt + priorDep
        const revChange = priorRevenue ? (((totalRevenue - priorRevenue) / priorRevenue) * 100).toFixed(1) : 'N/A'
        const netChange = priorNet ? (((totalNet - priorNet) / Math.abs(priorNet)) * 100).toFixed(1) : 'N/A'
        const ebitdaChange = priorEBITDA ? (((pdfEBITDA - priorEBITDA) / Math.abs(priorEBITDA)) * 100).toFixed(1) : 'N/A'

        const afterSubs = doc.lastAutoTable.finalY + 12
        doc.setFontSize(11)
        doc.setFont('helvetica', 'bold')
        doc.setTextColor(15, 14, 13)
        doc.text('Year-over-Year (' + priorYear + ' vs ' + selectedYear + ')', 14, afterSubs)

        autoTable(doc, {
          startY: afterSubs + 4,
          head: [['Metric', '' + priorYear, '' + selectedYear, 'Change']],
          body: [
            ['Revenue', '$' + Math.round(priorRevenue).toLocaleString(), '$' + Math.round(totalRevenue).toLocaleString(), revChange + '%'],
            ['Net Income', '$' + Math.round(priorNet).toLocaleString(), '$' + Math.round(totalNet).toLocaleString(), netChange + '%'],
            ['EBITDA', '$' + Math.round(priorEBITDA).toLocaleString(), '$' + Math.round(pdfEBITDA).toLocaleString(), ebitdaChange + '%'],
          ],
          headStyles: { fillColor: [15, 14, 13], textColor: [201, 168, 76], fontSize: 9 },
          bodyStyles: { fontSize: 9 },
          alternateRowStyles: { fillColor: [250, 247, 240] },
          margin: { left: 14, right: 14 },
        })
      }
    } catch (e) {}

    // Footer
    const pageHeight = doc.internal.pageSize.height
    doc.setFillColor(245, 241, 234)
    doc.rect(0, pageHeight - 12, 210, 12, 'F')
    doc.setTextColor(138, 128, 112)
    doc.setFontSize(7)
    doc.setFont('helvetica', 'normal')
    doc.text('Nectera Holdings · Confidential · necteraholdings.com', 105, pageHeight - 4, { align: 'center' })

    doc.save('Nectera-Financials-' + selectedYear + '.pdf')
  }

  const openDrilldown = async (companyKey) => {
    setDrilldown(companyKey)
    setDrilldownData(null)
    setLoadingDrilldown(true)
    const res = await fetch(`/api/qb/details?company=${companyKey}&year=${selectedYear}`)
    const d = await res.json()
    setDrilldownData(d)
    setLoadingDrilldown(false)
    fetch('/api/qb/cashflow?company=' + companyKey + '&year=' + selectedYear).then(function(r) { return r.json() }).then(function(cf) { setDrilldownCashflow(cf) }).catch(function() {})
  }

  const openReport = async (companyKey, type) => {
    setReportModal({ companyKey, type })
    setReportData(null)
    setLoadingReport(true)
    const res = await fetch('/api/qb/report?company=' + companyKey + '&type=' + type + '&year=' + selectedYear)
    const d = await res.json()
    setReportData(d)
    setLoadingReport(false)
  }

  const loadComments = async (task) => {
    const projectId = task.rowIndex || (task.companyKey + '-' + task.name.replace(/\s+/g, '-'))
    const res = await fetch('/api/comments?projectId=' + encodeURIComponent(projectId))
    setComments(await res.json())
  }

  const renderCommentText = (text) => {
    const parts = text.split(/(@\w[\w\s]*?)(?=\s@|\s[^@]|$)/g)
    const userNames = userList.map(u => u.name.toLowerCase())
    const result = []
    let i = 0
    const regex = /@([A-Za-z][\w\s]*?\w)/g
    let lastIndex = 0
    let match
    while ((match = regex.exec(text)) !== null) {
      const mentionName = match[1]
      const isUser = userNames.some(n => n === mentionName.toLowerCase() || n.startsWith(mentionName.toLowerCase()))
      if (lastIndex < match.index) result.push(text.slice(lastIndex, match.index))
      if (isUser) {
        result.push(<span key={i++} style={{ background: '#e8dcc8', color: '#0f0e0d', borderRadius: '4px', padding: '0.05rem 0.3rem', fontWeight: '600', fontSize: '0.78rem' }}>@{mentionName}</span>)
      } else {
        result.push(match[0])
      }
      lastIndex = match.index + match[0].length
    }
    if (lastIndex < text.length) result.push(text.slice(lastIndex))
    return result
  }

  const addProjectComment = async () => {
    if (!projectCommentText.trim() || !activeCommentProject) return
    const projectId = activeCommentProject.rowIndex || (activeCommentProject.companyKey + '-' + activeCommentProject.name.replace(/\s+/g, '-'))
    const res = await fetch('/api/comments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'add', projectId, text: projectCommentText, author: currentUser?.name || 'Unknown', authorId: currentUser?.id || '' })
    })
    const d = await res.json()
    if (d.comment) setComments(prev => [...prev, d.comment])

    // Send notifications to @mentioned users
    const mentionRegex = /@([A-Za-z][\w\s]*?\w)/g
    let m
    while ((m = mentionRegex.exec(projectCommentText)) !== null) {
      const mentionName = m[1].toLowerCase()
      const mentionedUser = userList.find(u => u.name.toLowerCase() === mentionName || u.name.toLowerCase().startsWith(mentionName))
      if (mentionedUser && mentionedUser.id !== currentUser?.id) {
        // In-app notification
        fetch('/api/mentions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'create',
            mentionedUserId: mentionedUser.id,
            mentionedByName: currentUser?.name || 'Someone',
            mentionedById: currentUser?.id,
            projectName: activeCommentProject.name,
            projectId: projectId,
            commentText: projectCommentText
          })
        })
        // Email notification
        if (mentionedUser.email) {
          fetch('/api/notifications', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'send',
              trigger: 'comment',
              toEmail: mentionedUser.email,
              toName: mentionedUser.name,
              toUserId: mentionedUser.id,
              subject: `${currentUser?.name || 'Someone'} mentioned you in ${activeCommentProject.name}`,
              title: 'You were mentioned in a discussion',
              body: `<strong>${currentUser?.name || 'Someone'}</strong> mentioned you in a comment on <strong>${activeCommentProject.name}</strong>:<br><br><em>"${projectCommentText}"</em>`,
              actionUrl: 'https://necteraholdings.com',
              actionLabel: 'View Discussion'
            })
          })
        }
      }
    }

    setProjectCommentText('')
    setShowMentionDropdown(false)
  }

  const reactToComment = async (commentId, emoji) => {
    const projectId = activeCommentProject.rowIndex || (activeCommentProject.companyKey + '-' + activeCommentProject.name.replace(/\s+/g, '-'))
    await fetch('/api/comments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'react', projectId, commentId, emoji, userId: currentUser?.id || 'anon' })
    })
    const updated = await fetch('/api/comments?projectId=' + encodeURIComponent(projectId)).then(r => r.json())
    setComments(updated)
    setShowEmojiFor(null)
  }

  const deleteProjectComment = async (commentId) => {
    const projectId = activeCommentProject.rowIndex || (activeCommentProject.companyKey + '-' + activeCommentProject.name.replace(/\s+/g, '-'))
    await fetch('/api/comments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete', projectId, commentId })
    })
    setComments(prev => prev.filter(c => c.id !== commentId))
  }

  const totalIncome = data.reduce((sum, s) => sum + getMetric(s.report, 'Total Income'), 0)
  const totalExpenses = data.reduce((sum, s) => sum + getTotalExpenses(s.report), 0)
  const totalNet = data.reduce((sum, s) => sum + getMetric(s.report, 'Net Income'), 0)
  const totalCOGS = data.reduce((sum, s) => sum + getMetric(s.report, 'Total Cost of Goods Sold'), 0)
  const totalGrossProfit = totalIncome - totalCOGS
  const totalOpex = data.reduce((sum, s) => sum + getMetric(s.report, 'Total Expenses'), 0)
  const totalDepreciation = data.reduce((sum, s) => sum + getMetric(s.report, 'Depreciation'), 0)
  const totalInterest = data.reduce((sum, s) => sum + getMetric(s.report, 'Interest Expense'), 0)
  const totalEBITDA = totalNet + totalInterest + totalDepreciation
  const grossMarginPct = totalIncome > 0 ? ((totalGrossProfit / totalIncome) * 100).toFixed(1) : '0.0'
  const netMarginPct = totalIncome > 0 ? ((totalNet / totalIncome) * 100).toFixed(1) : '0.0'
  const operatingMarginPct = totalIncome > 0 ? (((totalGrossProfit - totalOpex) / totalIncome) * 100).toFixed(1) : '0.0'

  const chartData = data.map(sub => ({
    name: shortName(sub.name),
    Revenue: getMetric(sub.report, 'Total Income'),
    Expenses: getTotalExpenses(sub.report),
    'Net Income': getMetric(sub.report, 'Net Income'),
  }))

  const companies = ['all', 'nectera', 'xtract', 'bcs', 'lush']
  const companyLabels = { all: 'All Companies', nectera: 'Nectera Holdings', xtract: 'Xtract', bcs: 'Bug Control', lush: 'Lush Green' }
  const statuses = ['all', 'Planning', 'In Progress', 'Complete']

  const companyKeys = {
    'Xtract Environmental Services': 'xtract',
    'Bug Control Specialist': 'bcs',
    'Lush Green Landscapes': 'lush',
  }

  const filteredTasks = tasks
    .filter(t => {
      const companyMatch = filterCompany === 'all' || t.companyKey === filterCompany
      const statusMatch = filterStatus === 'all' || (t.status || '').toLowerCase() === filterStatus.toLowerCase()
      const leadMatch = filterLead === 'all' || (t.lead || '') === filterLead
      return companyMatch && statusMatch && leadMatch
    })
    .sort((a, b) => {
      const aDate = a.dueDate ? new Date(a.dueDate) : null
      const bDate = b.dueDate ? new Date(b.dueDate) : null
      if (aDate && bDate) return aDate - bDate
      if (aDate) return -1
      if (bDate) return 1
      const ap = priorityOrder[(a.priority || '').toLowerCase()] ?? 4
      const bp = priorityOrder[(b.priority || '').toLowerCase()] ?? 4
      return ap - bp
    })

  // Load dismissed notifications and hidden bank accounts from localStorage

  useEffect(() => {
    try {
      const dismissed = JSON.parse(localStorage.getItem('dismissedNotifications') || '[]')
      setDismissedNotifications(dismissed)
    } catch {}
    try {
      const hidden = JSON.parse(localStorage.getItem('hiddenBankAccounts') || '[]')
      setHiddenBankAccounts(hidden)
    } catch {}
    // Employees loaded after auth
    // lightTasks loaded after auth
    // lightTasks loaded after auth
  }, [])

  const dismissNotification = (id) => {
    const updated = [...dismissedNotifications, id]
    setDismissedNotifications(updated)
    try { localStorage.setItem('dismissedNotifications', JSON.stringify(updated)) } catch {}
  }

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const in3Days = new Date(today)
  in3Days.setDate(in3Days.getDate() + 3)

  const today2 = new Date()
  today2.setHours(0, 0, 0, 0)
  const in3Days2 = new Date(today2)
  in3Days2.setDate(in3Days2.getDate() + 3)

  const taskNotifications = lightTasks.flatMap(task => {
    const notifs = []
    if (!task.name) return []
    const dueDate = task.dueDate ? new Date(task.dueDate + 'T12:00:00') : null
    const isComplete = (task.status || '').toLowerCase().includes('complete')
    const id_overdue = 'lt-overdue-' + task.name
    const id_soon = 'lt-soon-' + task.name
    if (!isComplete && dueDate && dueDate < today2) {
      notifs.push({ id: id_overdue, type: 'overdue', task: task.name, company: task.company, dueDate: task.dueDate })
    } else if (!isComplete && dueDate && dueDate <= in3Days2) {
      notifs.push({ id: id_soon, type: 'soon', task: task.name, company: task.company, dueDate: task.dueDate })
    }
    return notifs
  }).filter(n => !dismissedNotifications.includes(n.id))

  // Notes notifications - track who was notified
  const notesNotifications = Object.entries(notes).flatMap(([company, notesList]) =>
    (notesList || []).filter(n => n.notified).map(n => ({
      id: 'note-' + n.id,
      type: 'note',
      task: n.title,
      company,
      notifiedTo: n.notified,
      date: n.date,
    }))
  ).filter(n => !dismissedNotifications.includes(n.id))

  const notifications = tasks.flatMap(task => {
    const notifs = []
    if (!task.name) return []
    const dueDate = task.dueDate ? new Date(task.dueDate) : null
    const status = (task.status || '').toLowerCase()
    const isComplete = status.includes('complete')
    const id_overdue = 'overdue-' + task.companyKey + '-' + task.rowIndex
    const id_soon = 'soon-' + task.companyKey + '-' + task.rowIndex
    const id_new = 'new-' + task.companyKey + '-' + task.rowIndex

    if (!isComplete && dueDate && dueDate < today) {
      notifs.push({ id: id_overdue, type: 'overdue', task: task.name, company: task.company, dueDate: task.dueDate, companyKey: task.companyKey })
    } else if (!isComplete && dueDate && dueDate <= in3Days) {
      notifs.push({ id: id_soon, type: 'soon', task: task.name, company: task.company, dueDate: task.dueDate, companyKey: task.companyKey })
    }
    const created = task.createdDate ? new Date(task.createdDate) : null
    if (created && created >= today) {
      notifs.push({ id: id_new, type: 'new', task: task.name, company: task.company, companyKey: task.companyKey })
    }
    return notifs
  }).filter(n => !dismissedNotifications.includes(n.id))

  const activeTasks = tasks.filter(t => {
    const s = (t.status || '').toLowerCase()
    return !s.includes('complete') && s !== ''
  })

  const aggregateByPeriod = (monthly, p) => {
    if (!monthly || monthly.length === 0) return []
    if (p === 'monthly') return monthly
    if (p === 'yearly') {
      const total = monthly.reduce((acc, m) => ({ month: selectedYear, income: acc.income + m.income, expenses: acc.expenses + m.expenses, net: acc.net + m.net }), { income: 0, expenses: 0, net: 0 })
      return [{ ...total, month: selectedYear }]
    }
    if (p === 'quarterly') {
      const quarters = { Q1: { month: 'Q1', income: 0, expenses: 0, net: 0 }, Q2: { month: 'Q2', income: 0, expenses: 0, net: 0 }, Q3: { month: 'Q3', income: 0, expenses: 0, net: 0 }, Q4: { month: 'Q4', income: 0, expenses: 0, net: 0 } }
      const monthToQ = { Jan: 'Q1', Feb: 'Q1', Mar: 'Q1', Apr: 'Q2', May: 'Q2', Jun: 'Q2', Jul: 'Q3', Aug: 'Q3', Sep: 'Q3', Oct: 'Q4', Nov: 'Q4', Dec: 'Q4' }
      monthly.forEach(m => {
        const prefix = m.month.substring(0, 3)
        const q = monthToQ[prefix] || 'Q1'
        quarters[q].income += m.income
        quarters[q].expenses += m.expenses
        quarters[q].net += m.net
      })
      return Object.values(quarters)
    }
    return monthly
  }

  const periodToggle = (
    <div style={{ display: 'flex', gap: '0.25rem', background: theme === 'dark' ? '#2a2825' : '#f0ece0', borderRadius: '6px', padding: '0.2rem' }}>
      {['monthly', 'quarterly', 'yearly'].map(p => (
        <button key={p} onClick={() => setPeriod(p)} style={{ padding: '0.25rem 0.6rem', borderRadius: '4px', border: 'none', background: period === p ? (theme === 'dark' ? '#333' : 'white') : 'transparent', color: period === p ? (theme === 'dark' ? '#e8e2d9' : '#0f0e0d') : '#8a8070', fontSize: '0.7rem', cursor: 'pointer', fontWeight: period === p ? '600' : '400', textTransform: 'capitalize' }}>
          {p.charAt(0).toUpperCase() + p.slice(1)}
        </button>
      ))}
    </div>
  )

  const selectStyle = (colors) => ({
    background: colors.bg,
    color: colors.color,
    border: 'none',
    borderRadius: '20px',
    padding: '0.15rem 0.5rem',
    fontSize: '0.65rem',
    fontWeight: '500',
    cursor: 'pointer',
  })

  const isDeveloper = currentUser?.role === 'developer'
  if (isDeveloper && page === 'financials') setPage('home')
  const navItems = [
    { id: 'home', label: 'Home' },
    ...(isDeveloper ? [] : [{ id: 'financials', label: 'Financials' }, { id: 'goals', label: 'Goals' }]),
    { id: 'messages', label: 'Messages' },
    { id: 'calendar', label: 'Calendar' },
    { id: 'notes', label: 'Notes' },
    { id: 'tasks', label: 'Tasks' },
    { id: 'projects', label: 'Projects' },
    { id: 'team', label: 'Team' },
    ...(currentUser?.role === 'admin' ? [{ id: 'settings', label: 'Settings' }] : []),
  ]

  const loadAllSubtasks = async (taskList) => {
    const ids = taskList.map(t => t.rowIndex || (t.companyKey + '-' + t.name.replace(/\s+/g, '-')))
    const results = {}
    await Promise.all(ids.map(async (pid) => {
      try {
        const res = await fetch('/api/subtasks?projectId=' + encodeURIComponent(pid))
        const d = await res.json()
        if ((d.subtasks || []).length > 0) results[pid] = d.subtasks
      } catch {}
    }))
    setSubtasks(prev => ({ ...prev, ...results }))
  }

  const loadSubtasks = async (projectId) => {
    try {
      const res = await fetch('/api/subtasks?projectId=' + encodeURIComponent(projectId))
      const d = await res.json()
      setSubtasks(prev => ({ ...prev, [projectId]: d.subtasks || [] }))
    } catch {}
  }

  const saveSubtasks = async (projectId, items) => {
    setSubtasks(prev => ({ ...prev, [projectId]: items }))
    try {
      await fetch('/api/subtasks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ projectId, subtasks: items }) })
    } catch {}
  }

  const addSubtask = (projectId, text) => {
    if (!text.trim()) return
    const items = subtasks[projectId] || []
    const newItem = { id: Date.now(), text: text.trim(), done: false, createdAt: new Date().toISOString() }
    saveSubtasks(projectId, [...items, newItem])
    setNewSubtaskText('')
  }

  const toggleSubtask = (projectId, subtaskId) => {
    const items = (subtasks[projectId] || []).map(s => s.id === subtaskId ? { ...s, done: !s.done } : s)
    saveSubtasks(projectId, items)
  }

  const deleteSubtask = (projectId, subtaskId) => {
    const items = (subtasks[projectId] || []).filter(s => s.id !== subtaskId)
    saveSubtasks(projectId, items)
  }

  // Process recurring tasks
  useEffect(() => {
    if (lightTasks.length === 0) return
    const today = new Date().toISOString().split('T')[0]
    let updated = [...lightTasks]
    let changed = false
    updated.forEach((task, idx) => {
      if (task.recurrence && task.recurrence !== 'none' && task.status === 'Complete' && task.dueDate) {
        const due = new Date(task.dueDate + 'T12:00:00')
        let nextDue = new Date(due)
        if (task.recurrence === 'daily') nextDue.setDate(due.getDate() + 1)
        else if (task.recurrence === 'weekly') nextDue.setDate(due.getDate() + 7)
        else if (task.recurrence === 'monthly') nextDue.setMonth(due.getMonth() + 1)
        const nextDueStr = nextDue.toISOString().split('T')[0]
        if (nextDueStr <= today && !updated.some(t => t.name === task.name && t.dueDate === nextDueStr && t !== task)) {
          updated.push({ ...task, status: 'Not Started', dueDate: nextDueStr, createdDate: today, completedDate: undefined })
          changed = true
        }
      }
    })
    if (changed) {
      setLightTasks(updated)
      fetch('/api/lighttasks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tasks: updated }) }).catch(() => {})
    }
  }, [lightTasks.filter(t => t.status === 'Complete').length])

  const effectiveCommenterName = currentUser ? currentUser.name : commenterName

  const handleUserLogin = async () => {
    setLoginLoading(true)
    setLoginError('')
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: loginUsername, password: loginPassword }),
      })
      const data = await res.json()
      if (res.ok && data.success && data.user) {
        setCurrentUser(data.user)
        setAuthed(true)
        setLoginPassword('')
      } else {
        setLoginError(data.error || 'Invalid credentials')
      }
    } catch {
      setLoginError('Connection error')
    }
    setLoginLoading(false)
  }

  const handleLogout = async () => {
    try {
      await fetch('/api/logout', { method: 'POST', credentials: 'same-origin' })
    } catch {}
    setCurrentUser(null)
    setAuthed(false)
    setLoginPassword('')
    try { localStorage.removeItem('currentUser') } catch {}
  }

  if (!sessionChecked) {
    return (
      <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center', background: '#0f0e0d', fontFamily: "'DM Sans', sans-serif" }}>
        <div style={{ color: '#c9a84c', fontFamily: "'DM Serif Display', serif", fontSize: '1.4rem' }}>Nectera</div>
      </div>
    )
  }

  if (!authed) {
    return (
      <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center', background: '#0f0e0d', fontFamily: "'DM Sans', sans-serif" }}>
        <div style={{ background: theme === 'dark' ? '#2a2825' : '#f4f0e8', borderRadius: '16px', padding: '2.5rem', width: '380px', maxWidth: '90vw', boxShadow: '0 8px 40px rgba(0,0,0,0.4)' }}>
          <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
            <div style={{ width: '44px', height: '44px', borderRadius: '10px', background: '#0f0e0d', color: '#c9a84c', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.1rem', fontWeight: '700', margin: '0 auto 0.85rem auto', fontFamily: "'DM Serif Display', serif" }}>N</div>
            <h1 style={{ fontSize: '1.4rem', marginBottom: '0.25rem', color: theme === 'dark' ? '#e8e2d9' : '#0f0e0d', fontFamily: "'DM Serif Display', serif", fontWeight: '400' }}>Nectera Holdings</h1>
          </div>
          <>
              <p style={{ fontSize: '0.85rem', color: '#8a8070', marginBottom: '1.5rem' }}>Sign in to your account</p>
              <form onSubmit={e => { e.preventDefault(); handleUserLogin() }} method="post" autoComplete="on">
              <input type="text" name="username" id="username" autoComplete="username" value={loginUsername} onChange={e => setLoginUsername(e.target.value)} placeholder="Username" autoFocus style={{ width: '100%', padding: '0.6rem 0.75rem', borderRadius: '4px', border: theme === 'dark' ? '1px solid #333' : '1px solid #e0d8cc', fontSize: '0.9rem', marginBottom: '0.5rem', boxSizing: 'border-box', outline: 'none' }} />
              <input type="password" name="password" id="password" autoComplete="current-password" value={loginPassword} onChange={e => setLoginPassword(e.target.value)} placeholder="Password" style={{ width: '100%', padding: '0.6rem 0.75rem', borderRadius: '4px', border: theme === 'dark' ? '1px solid #333' : '1px solid #e0d8cc', fontSize: '0.9rem', marginBottom: '0.75rem', boxSizing: 'border-box', outline: 'none' }} />
              {loginError && <p style={{ color: '#b85c38', fontSize: '0.8rem', marginBottom: '0.75rem', marginTop: '-0.25rem' }}>{loginError}</p>}
              <button type="submit" disabled={loginLoading} style={{ width: '100%', padding: '0.6rem', borderRadius: '4px', border: 'none', background: '#0f0e0d', color: 'white', fontSize: '0.9rem', cursor: 'pointer', fontWeight: '500', opacity: loginLoading ? 0.6 : 1 }}>{loginLoading ? 'Signing in...' : 'Sign In'}</button>
              </form>
              <button type="button" onClick={() => setShowForgotPassword(!showForgotPassword)} style={{ marginTop: '0.5rem', width: '100%', background: 'none', border: 'none', color: '#8a8070', fontSize: '0.78rem', cursor: 'pointer', textDecoration: 'underline' }}>Forgot password?</button>
              {showForgotPassword && (
                <div style={{ marginTop: '0.75rem', padding: '0.75rem', background: theme === 'dark' ? '#2a2825' : '#f4f0e8', borderRadius: '6px' }}>
                  <p style={{ fontSize: '0.78rem', color: theme === 'dark' ? '#d4cfc6' : '#3a3530', margin: '0 0 0.5rem 0' }}>Enter your email to receive a reset link</p>
                  <input value={forgotEmail} onChange={e => setForgotEmail(e.target.value)} placeholder="your@email.com" style={{ width: '100%', padding: '0.4rem 0.6rem', borderRadius: '4px', border: theme === 'dark' ? '1px solid #333' : '1px solid #e0d8cc', fontSize: '0.82rem', marginBottom: '0.5rem', boxSizing: 'border-box', outline: 'none' }} />
                  {forgotStatus && <p style={{ fontSize: '0.75rem', color: '#4a6741', margin: '0 0 0.5rem 0' }}>{forgotStatus}</p>}
                  <button onClick={async () => {
                    const res = await fetch('/api/auth/forgot-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: forgotEmail }) })
                    setForgotStatus('If that email exists, a reset link has been sent!')
                    setForgotEmail('')
                  }} style={{ width: '100%', padding: '0.4rem', borderRadius: '8px', border: 'none', background: '#0f0e0d', color: 'white', cursor: 'pointer', transition: 'transform 0.15s, opacity 0.15s', fontSize: '0.78rem' }}>Send Reset Link</button>
                </div>
              )}
            </>
        </div>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', height: '100vh', fontFamily: 'sans-serif' }}>

      {showModal && (
        <div style={{ position: 'fixed', inset: 0, background: theme === 'dark' ? 'rgba(0,0,0,0.7)' : 'rgba(0,0,0,0.5)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', borderRadius: '8px', padding: '1.5rem', width: '500px', maxWidth: '100%', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.1rem' }}>New Task</h2>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer', color: '#8a8070' }}>X</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={labelStyle}>Company *</label>
                <select value={newTask.companyKey} onChange={e => setNewTask(t => ({ ...t, companyKey: e.target.value }))} style={inputStyle}>
                  <option value="">Select company...</option>
                  <option value="nectera">Nectera Holdings</option>
                  <option value="xtract">Xtract Environmental Services</option>
                  <option value="bcs">Bug Control Specialist</option>
                  <option value="lush">Lush Green Landscapes</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>Task Name *</label>
                <input value={newTask.name} onChange={e => setNewTask(t => ({ ...t, name: e.target.value }))} placeholder="What needs to be done?" style={inputStyle} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={labelStyle}>Status</label>
                  <select value={newTask.status} onChange={e => setNewTask(t => ({ ...t, status: e.target.value }))} style={inputStyle}>
                    <option value="">No status</option>
                    <option value="Planning">Planning</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Complete">Complete</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Priority</label>
                  <select value={newTask.priority} onChange={e => setNewTask(t => ({ ...t, priority: e.target.value }))} style={inputStyle}>
                    <option value="">No priority</option>
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={labelStyle}>Project Lead</label>
                  <div style={{ position: 'relative' }}>
                    <input value={newTask.lead} onChange={e => setNewTask(t => ({ ...t, lead: e.target.value }))} onFocus={e => e.target.setAttribute('data-open', 'true')} onBlur={e => setTimeout(() => e.target.removeAttribute('data-open'), 150)} placeholder="Name..." style={inputStyle} autoComplete="off" />
                    {newTask.lead && userList.filter(u => u.name.toLowerCase().includes(newTask.lead.toLowerCase()) && u.name.toLowerCase() !== newTask.lead.toLowerCase()).length > 0 && (
                      <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: theme === 'dark' ? '#2a2825' : 'white', borderRadius: '8px', boxShadow: '0 4px 16px rgba(0,0,0,0.15)', border: theme === 'dark' ? '1px solid #444' : '1px solid #e0d8cc', zIndex: 20, maxHeight: '150px', overflowY: 'auto' }}>
                        {userList.filter(u => u.name.toLowerCase().includes(newTask.lead.toLowerCase()) && u.name.toLowerCase() !== newTask.lead.toLowerCase()).map(u => (
                          <div key={u.id} onMouseDown={e => { e.preventDefault(); setNewTask(t => ({ ...t, lead: u.name })) }} style={{ padding: '0.5rem 0.75rem', cursor: 'pointer', fontSize: '0.82rem', color: theme === 'dark' ? '#e8e2d9' : '#1a1814', borderBottom: theme === 'dark' ? '1px solid #333' : '1px solid #f0ece4' }}>{u.name}</div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <div>
                  <label style={labelStyle}>Due Date</label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <input value={newTask.dueDate} onChange={e => setNewTask(t => ({ ...t, dueDate: e.target.value }))} placeholder="MM/DD/YYYY" style={{ ...inputStyle, paddingRight: '2.2rem' }} />
                    <input type="date" id="newTaskDatePicker" onChange={e => { const v = e.target.value; if (v) { const [y, m, d] = v.split('-'); setNewTask(t => ({ ...t, dueDate: `${m}/${d}/${y}` })) } }} style={{ position: 'absolute', opacity: 0, width: 0, height: 0, right: '0.5rem' }} />
                    <button type="button" onClick={() => document.getElementById('newTaskDatePicker').showPicker()} style={{ position: 'absolute', right: '0.5rem', background: 'none', border: 'none', cursor: 'pointer', padding: '0.2rem', fontSize: '1rem', color: theme === 'dark' ? '#a09080' : '#8a8070', display: 'flex', alignItems: 'center' }} title="Pick a date">📅</button>
                  </div>
                </div>
              </div>
              <div>
                <label style={labelStyle}>Team Members</label>
                <div style={{ position: 'relative' }}>
                  <input value={newTask.teamMembers} onChange={e => setNewTask(t => ({ ...t, teamMembers: e.target.value }))} onFocus={e => e.target.setAttribute('data-open', 'true')} onBlur={e => setTimeout(() => e.target.removeAttribute('data-open'), 150)} placeholder="Names separated by commas..." style={inputStyle} autoComplete="off" />
                  {(() => {
                    const parts = newTask.teamMembers.split(',')
                    const currentTyping = parts[parts.length - 1].trim().toLowerCase()
                    const alreadyAdded = parts.slice(0, -1).map(p => p.trim().toLowerCase()).filter(Boolean)
                    const matches = currentTyping ? userList.filter(u => u.name.toLowerCase().includes(currentTyping) && u.name.toLowerCase() !== currentTyping && !alreadyAdded.includes(u.name.toLowerCase())) : []
                    return matches.length > 0 ? (
                      <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: theme === 'dark' ? '#2a2825' : 'white', borderRadius: '8px', boxShadow: '0 4px 16px rgba(0,0,0,0.15)', border: theme === 'dark' ? '1px solid #444' : '1px solid #e0d8cc', zIndex: 20, maxHeight: '150px', overflowY: 'auto' }}>
                        {matches.map(u => (
                          <div key={u.id} onMouseDown={e => { e.preventDefault(); const before = parts.slice(0, -1).map(p => p.trim()).filter(Boolean); before.push(u.name); setNewTask(t => ({ ...t, teamMembers: before.join(', ') + ', ' })) }} style={{ padding: '0.5rem 0.75rem', cursor: 'pointer', fontSize: '0.82rem', color: theme === 'dark' ? '#e8e2d9' : '#1a1814', borderBottom: theme === 'dark' ? '1px solid #333' : '1px solid #f0ece4' }}>{u.name}</div>
                        ))}
                      </div>
                    ) : null
                  })()}
                </div>
              </div>
              <div>
                <label style={labelStyle}>Notes</label>
                <textarea value={newTask.notes} onChange={e => setNewTask(t => ({ ...t, notes: e.target.value }))} placeholder="Additional details..." style={{ ...inputStyle, height: '100px', resize: 'vertical' }} />
              </div>
              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                <button onClick={() => setShowModal(false)} style={{ padding: '0.5rem 1rem', borderRadius: '4px', border: '1px solid #e0d8cc', background: theme === 'dark' ? '#1e1e1e' : 'white', cursor: 'pointer', fontSize: '0.85rem' }}>Cancel</button>
                <button onClick={handleCreate} disabled={creating || !newTask.name || !newTask.companyKey} style={{ padding: '0.5rem 1.25rem', borderRadius: '8px', border: 'none', background: '#0f0e0d', color: 'white', cursor: 'pointer', transition: 'transform 0.15s, opacity 0.15s', fontSize: '0.85rem', opacity: (creating || !newTask.name || !newTask.companyKey) ? 0.5 : 1 }}>
                  {creating ? 'Creating...' : 'Create Task'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {!isMobile && (
        <div style={{ width: '220px', background: '#0f0e0d', color: '#f5f1ea', padding: '2rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '1.5rem', flexShrink: 0 }}>
          <div style={{ borderBottom: '1px solid #2a2825', paddingBottom: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <div style={{ width: '28px', height: '28px', borderRadius: '7px', background: '#c9a84c', color: theme === 'dark' ? '#e8e2d9' : '#0f0e0d', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8rem', fontWeight: '700', flexShrink: 0, fontFamily: "'DM Serif Display', serif" }}>N</div>
              <h2 style={{ fontSize: '1.1rem', margin: 0, fontFamily: "'DM Serif Display', serif", fontWeight: '400', letterSpacing: '0.02em' }}>Nectera Holdings</h2>
            </div>
          </div>
          <nav style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {navItems.map(item => (
              <button key={item.id} onClick={() => { setPage(item.id); setDrilldown(null) }} style={{ background: page === item.id && !drilldown ? 'rgba(201,168,76,0.08)' : 'transparent', color: page === item.id && !drilldown ? '#c9a84c' : '#d4cfc8', border: 'none', borderLeft: page === item.id && !drilldown ? '2px solid #c9a84c' : '2px solid transparent', borderRadius: '0 6px 6px 0', padding: '0.5rem 0.75rem', textAlign: 'left', cursor: 'pointer', fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <NavIcon id={item.id} active={page === item.id && !drilldown} />
                {item.label}

              </button>
            ))}
          </nav>
          <div style={{ marginTop: 'auto' }}>
            <div style={{ fontSize: '0.68rem', color: '#444', paddingTop: '1rem', borderTop: '1px solid #2a2825' }}>Live · QuickBooks + Sheets</div>
          </div>
        </div>
      )}

      {showNotifications && (
        <div style={{ position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', width: isMobile ? '90vw' : '440px', background: theme === 'dark' ? '#1e1e1e' : 'white', border: 'none', borderRadius: '14px', boxShadow: '0 2px 16px rgba(0,0,0,0.07)', boxShadow: '0 4px 24px rgba(0,0,0,0.15)', zIndex: 150, maxHeight: '70vh', minHeight: '300px', overflowY: 'auto' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem 1.25rem', borderBottom: '1px solid #f0ece0' }}>
            <span style={{ fontWeight: '600', fontSize: '0.95rem' }}>Notifications</span>
            <button onClick={() => setShowNotifications(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#8a8070', fontSize: '1rem' }}>X</button>
          </div>
          <div style={{ display: 'flex', borderBottom: '1px solid #f0ece0' }}>
            {[['mentions', 'Mentions', mentionNotifications.filter(n => !n.is_read).length], ['projects', 'Projects', notifications.length], ['tasks', 'Tasks', taskNotifications.length], ['notes', 'Notes', notesNotifications.length]].map(([id, label, count]) => (
              <button key={id} onClick={() => setNotifTab(id)} style={{ flex: 1, padding: '0.6rem', border: 'none', background: 'none', cursor: 'pointer', fontSize: '0.78rem', fontWeight: notifTab === id ? '600' : '400', color: notifTab === id ? (theme === 'dark' ? '#e8e2d9' : '#0f0e0d') : '#8a8070', borderBottom: notifTab === id ? '2px solid #c9a84c' : '2px solid transparent' }}>
                {label}{count > 0 ? ' (' + count + ')' : ''}
              </button>
            ))}
          </div>
          {notifTab === 'mentions' && mentionNotifications.length === 0 && <div style={{ padding: '2rem', textAlign: 'center', color: '#8a8070', fontSize: '0.85rem' }}>No mentions yet</div>}
          {notifTab === 'mentions' && mentionNotifications.length > 0 && (
            <div>
              {mentionNotifications.filter(n => !n.is_read).length > 0 && (
                <div style={{ padding: '0.5rem 1.25rem', textAlign: 'right' }}>
                  <button onClick={async () => {
                    await fetch('/api/mentions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'mark_all_read', userId: currentUser?.id }) })
                    setMentionNotifications(prev => prev.map(n => ({ ...n, is_read: true })))
                  }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#c9a84c', fontSize: '0.72rem', fontWeight: '500' }}>Mark all read</button>
                </div>
              )}
              {mentionNotifications.map(n => (
                <div key={n.id} style={{ padding: '0.75rem 1.25rem', borderBottom: '1px solid #f5f1ea', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem', background: n.is_read ? 'transparent' : (theme === 'dark' ? '#2a2520' : '#fdf8f0') }}>
                  <div style={{ flex: 1, cursor: 'pointer' }} onClick={async () => {
                    if (!n.is_read) {
                      await fetch('/api/mentions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'mark_read', notificationId: n.id }) })
                      setMentionNotifications(prev => prev.map(mn => mn.id === n.id ? { ...mn, is_read: true } : mn))
                    }
                    setPage('projects'); setShowNotifications(false)
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.2rem' }}>
                      <span style={{ fontSize: '0.7rem', padding: '0.1rem 0.4rem', borderRadius: '20px', background: '#e8dcc8', color: '#0f0e0d', fontWeight: '600' }}>@mention</span>
                      {!n.is_read && <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#c9a84c', flexShrink: 0 }} />}
                    </div>
                    <div style={{ fontSize: '0.85rem', fontWeight: '500', color: theme === 'dark' ? '#e8e2d9' : '#0f0e0d' }}>{n.mentioned_by_name} mentioned you</div>
                    <div style={{ fontSize: '0.75rem', color: '#8a8070', marginTop: '0.15rem' }}>in {n.project_name}</div>
                    <div style={{ fontSize: '0.72rem', color: theme === 'dark' ? '#a09880' : '#6b6560', marginTop: '0.3rem', fontStyle: 'italic', lineHeight: 1.4 }}>"{n.comment_text?.length > 80 ? n.comment_text.slice(0, 80) + '...' : n.comment_text}"</div>
                    <div style={{ fontSize: '0.65rem', color: '#a09880', marginTop: '0.25rem' }}>{new Date(n.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</div>
                  </div>
                  <button onClick={async () => {
                    await fetch('/api/mentions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'dismiss', notificationId: n.id }) })
                    setMentionNotifications(prev => prev.filter(mn => mn.id !== n.id))
                  }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#ccc', fontSize: '0.85rem', padding: '0.1rem', flexShrink: 0 }}>✕</button>
                </div>
              ))}
            </div>
          )}
          {notifTab === 'projects' && notifications.length === 0 && <div style={{ padding: '2rem', textAlign: 'center', color: '#8a8070', fontSize: '0.85rem' }}>No project alerts</div>}
          {notifTab === 'tasks' && taskNotifications.length === 0 && <div style={{ padding: '2rem', textAlign: 'center', color: '#8a8070', fontSize: '0.85rem' }}>No task alerts</div>}
          {notifTab === 'tasks' && taskNotifications.map(n => (
            <div key={n.id} style={{ padding: '0.75rem 1.25rem', borderBottom: '1px solid #f5f1ea', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem' }}>
              <div style={{ flex: 1, cursor: 'pointer' }} onClick={() => { setPage('tasks'); setShowNotifications(false) }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.2rem' }}>
                  <span style={{ fontSize: '0.7rem', padding: '0.1rem 0.4rem', borderRadius: '20px', background: n.type === 'overdue' ? '#fde8e8' : '#fdf3e0', color: n.type === 'overdue' ? '#b85c38' : '#9a6a20', fontWeight: '600' }}>
                    {n.type === 'overdue' ? 'Overdue' : 'Due Soon'}
                  </span>
                  {n.company && <span style={{ fontSize: '0.65rem', color: '#8a8070' }}>{n.company.split(' ')[0]}</span>}
                </div>
                <div style={{ fontSize: '0.85rem', fontWeight: '500', color: theme === 'dark' ? '#e8e2d9' : '#0f0e0d' }}>{n.task}</div>
                {n.dueDate && <div style={{ fontSize: '0.7rem', color: '#8a8070', marginTop: '0.15rem' }}>Due: {n.dueDate}</div>}
              </div>
              <button onClick={() => dismissNotification(n.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#ccc', fontSize: '0.85rem', padding: '0.1rem', flexShrink: 0 }}>✕</button>
            </div>
          ))}
          {notifTab === 'notes' && notesNotifications.length === 0 && <div style={{ padding: '2rem', textAlign: 'center', color: '#8a8070', fontSize: '0.85rem' }}>No note notifications</div>}
          {notifTab === 'notes' && notesNotifications.map(n => (
            <div key={n.id} style={{ padding: '0.75rem 1.25rem', borderBottom: '1px solid #f5f1ea', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem' }}>
              <div style={{ flex: 1, cursor: 'pointer' }} onClick={() => { setPage('notes'); setSelectedNoteCompany(n.company); setShowNotifications(false) }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.2rem' }}>
                  <span style={{ fontSize: '0.7rem', padding: '0.1rem 0.4rem', borderRadius: '20px', background: theme === 'dark' ? '#1a2a1a' : '#e8f0e8', color: '#4a6741', fontWeight: '600' }}>Note</span>
                  <span style={{ fontSize: '0.65rem', color: '#8a8070' }}>{n.company?.split(' ')[0]}</span>
                </div>
                <div style={{ fontSize: '0.85rem', fontWeight: '500', color: theme === 'dark' ? '#e8e2d9' : '#0f0e0d' }}>{n.task}</div>
                {n.notifiedTo && <div style={{ fontSize: '0.7rem', color: '#8a8070', marginTop: '0.15rem' }}>Notified: {n.notifiedTo}</div>}
              </div>
              <button onClick={() => dismissNotification(n.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#ccc', fontSize: '0.85rem', padding: '0.1rem', flexShrink: 0 }}>✕</button>
            </div>
          ))}
          {notifTab === 'projects' && notifications.map(n => (
            <div key={n.id} style={{ padding: '0.75rem 1.25rem', borderBottom: '1px solid #f5f1ea', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem' }}>
              <div style={{ flex: 1, cursor: 'pointer' }} onClick={() => { setPage('projects'); if (n.companyKey) setFilterCompany(n.companyKey); setShowNotifications(false) }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.2rem' }}>
                  <span style={{ fontSize: '0.7rem', padding: '0.1rem 0.4rem', borderRadius: '20px',
                    background: n.type === 'overdue' ? '#fde8e8' : n.type === 'soon' ? '#fdf3e0' : '#e8f0e8',
                    color: n.type === 'overdue' ? '#b85c38' : n.type === 'soon' ? '#9a6a20' : '#4a6741',
                    fontWeight: '600' }}>
                    {n.type === 'overdue' ? 'Overdue' : n.type === 'soon' ? 'Due Soon' : 'New Task'}
                  </span>
                  <span style={{ fontSize: '0.65rem', color: '#8a8070' }}>{n.company?.split(' ')[0]}</span>
                </div>
                <div style={{ fontSize: '0.85rem', fontWeight: '500', color: theme === 'dark' ? '#e8e2d9' : '#0f0e0d' }}>{n.task}</div>
                {n.dueDate && <div style={{ fontSize: '0.7rem', color: '#8a8070', marginTop: '0.15rem' }}>Due: {n.dueDate}</div>}
              </div>
              <button onClick={() => dismissNotification(n.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#ccc', fontSize: '0.85rem', padding: '0.1rem', flexShrink: 0 }}>✕</button>
            </div>
          ))}
        </div>
      )}

      {showEmployeeModal && (
        <div style={{ position: 'fixed', inset: 0, background: theme === 'dark' ? 'rgba(0,0,0,0.7)' : 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', borderRadius: '8px', padding: '1.5rem', width: '480px', maxWidth: '100%', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.1rem' }}>{editingEmployee !== null ? 'Edit Employee' : 'Add Employee'}</h2>
              <button onClick={() => { setShowEmployeeModal(false); setEditingEmployee(null); setEmployeeForm({ name: '', role: '', company: '', phone: '', email: '', photo: '', department: '', startDate: '', notes: '' }) }} style={{ background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer', color: '#8a8070' }}>X</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={labelStyle}>Full Name *</label>
                <input value={employeeForm.name} onChange={e => setEmployeeForm(f => ({ ...f, name: e.target.value }))} placeholder="Jane Smith" style={inputStyle} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={labelStyle}>Role / Title</label>
                  <input value={employeeForm.role} onChange={e => setEmployeeForm(f => ({ ...f, role: e.target.value }))} placeholder="Operations Manager" style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Company</label>
                  <select value={employeeForm.company} onChange={e => setEmployeeForm(f => ({ ...f, company: e.target.value }))} style={inputStyle}>
                    <option value="">Select company...</option>
                    <option value="Nectera Holdings">Nectera Holdings</option>
                    <option value="Xtract Environmental Services">Xtract Environmental Services</option>
                    <option value="Bug Control Specialist">Bug Control Specialist</option>
                    <option value="Lush Green Landscapes">Lush Green Landscapes</option>
                  </select>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={labelStyle}>Phone</label>
                  <input value={employeeForm.phone} onChange={e => setEmployeeForm(f => ({ ...f, phone: e.target.value }))} placeholder="(555) 555-5555" style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Email</label>
                  <input value={employeeForm.email} onChange={e => setEmployeeForm(f => ({ ...f, email: e.target.value }))} placeholder="jane@company.com" style={inputStyle} />
                </div>
              </div>
              <div>
                <label style={labelStyle}>Photo URL (optional)</label>
                <input value={employeeForm.photo} onChange={e => setEmployeeForm(f => ({ ...f, photo: e.target.value }))} placeholder="https://..." style={inputStyle} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={labelStyle}>Department</label>
                  <input value={employeeForm.department || ''} onChange={e => setEmployeeForm(f => ({ ...f, department: e.target.value }))} placeholder="Operations" style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Start Date</label>
                  <input type="date" value={employeeForm.startDate || ''} onChange={e => setEmployeeForm(f => ({ ...f, startDate: e.target.value }))} style={inputStyle} />
                </div>
              </div>
              <div>
                <label style={labelStyle}>Notes</label>
                <textarea value={employeeForm.notes || ''} onChange={e => setEmployeeForm(f => ({ ...f, notes: e.target.value }))} placeholder="Any additional info..." style={{ ...inputStyle, height: '60px', resize: 'vertical' }} />
              </div>
              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
                <button onClick={() => { setShowEmployeeModal(false); setEditingEmployee(null); setEmployeeForm({ name: '', role: '', company: '', phone: '', email: '', photo: '', department: '', startDate: '', notes: '' }) }} style={{ padding: '0.5rem 1rem', borderRadius: '4px', border: '1px solid #e0d8cc', background: theme === 'dark' ? '#1e1e1e' : 'white', cursor: 'pointer', fontSize: '0.85rem' }}>Cancel</button>
                <button onClick={() => saveEmployee(employeeForm)} disabled={!employeeForm.name} style={{ padding: '0.5rem 1.25rem', borderRadius: '8px', border: 'none', background: '#0f0e0d', color: 'white', cursor: 'pointer', transition: 'transform 0.15s, opacity 0.15s', fontSize: '0.85rem', fontWeight: '500', opacity: !employeeForm.name ? 0.5 : 1 }}>
                  {editingEmployee !== null ? 'Save Changes' : 'Add Employee'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showLightTaskModal && (
        <div style={{ position: 'fixed', inset: 0, background: theme === 'dark' ? 'rgba(0,0,0,0.7)' : 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', borderRadius: '8px', padding: '1.5rem', width: '480px', maxWidth: '100%', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.1rem' }}>{editingLightTask !== null ? 'Edit Task' : 'Add Task'}</h2>
              <button onClick={() => { setShowLightTaskModal(false); setEditingLightTask(null); setLightTaskForm({ name: '', assignedTo: '', dueDate: '', priority: 'Medium', company: '', status: 'Not Started', notes: '', recurrence: 'none' }) }} style={{ background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer', color: '#8a8070' }}>X</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={labelStyle}>Task Name *</label>
                <input value={lightTaskForm.name} onChange={e => setLightTaskForm(f => ({ ...f, name: e.target.value }))} placeholder="What needs to be done?" style={inputStyle} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={labelStyle}>Assigned To</label>
                  <div style={{ position: 'relative' }}>
                    <input value={lightTaskForm.assignedTo} onChange={e => setLightTaskForm(f => ({ ...f, assignedTo: e.target.value }))} onFocus={e => e.target.setAttribute('data-open', 'true')} onBlur={e => setTimeout(() => e.target.removeAttribute('data-open'), 150)} placeholder="Name..." style={inputStyle} autoComplete="off" />
                    {lightTaskForm.assignedTo && userList.filter(u => u.name.toLowerCase().includes(lightTaskForm.assignedTo.toLowerCase()) && u.name.toLowerCase() !== lightTaskForm.assignedTo.toLowerCase()).length > 0 && (
                      <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: theme === 'dark' ? '#2a2825' : 'white', borderRadius: '8px', boxShadow: '0 4px 16px rgba(0,0,0,0.15)', border: theme === 'dark' ? '1px solid #444' : '1px solid #e0d8cc', zIndex: 20, maxHeight: '150px', overflowY: 'auto' }}>
                        {userList.filter(u => u.name.toLowerCase().includes(lightTaskForm.assignedTo.toLowerCase()) && u.name.toLowerCase() !== lightTaskForm.assignedTo.toLowerCase()).map(u => (
                          <div key={u.id} onMouseDown={e => { e.preventDefault(); setLightTaskForm(f => ({ ...f, assignedTo: u.name })) }} style={{ padding: '0.5rem 0.75rem', cursor: 'pointer', fontSize: '0.82rem', color: theme === 'dark' ? '#e8e2d9' : '#1a1814', borderBottom: theme === 'dark' ? '1px solid #333' : '1px solid #f0ece4' }}>{u.name}</div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <div>
                  <label style={labelStyle}>Due Date</label>
                  <input type="date" value={lightTaskForm.dueDate} onChange={e => setLightTaskForm(f => ({ ...f, dueDate: e.target.value }))} style={inputStyle} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={labelStyle}>Priority</label>
                  <select value={lightTaskForm.priority} onChange={e => setLightTaskForm(f => ({ ...f, priority: e.target.value }))} style={inputStyle}>
                    <option>High</option>
                    <option>Medium</option>
                    <option>Low</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Status</label>
                  <select value={lightTaskForm.status} onChange={e => setLightTaskForm(f => ({ ...f, status: e.target.value }))} style={inputStyle}>
                    <option>Not Started</option>
                    <option>In Progress</option>
                    <option>Blocked</option>
                    <option>Complete</option>
                  </select>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={labelStyle}>Repeat</label>
                  <select value={lightTaskForm.recurrence || 'none'} onChange={e => setLightTaskForm(f => ({ ...f, recurrence: e.target.value }))} style={inputStyle}>
                    <option value="none">No repeat</option>
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Company</label>
                <select value={lightTaskForm.company} onChange={e => setLightTaskForm(f => ({ ...f, company: e.target.value }))} style={inputStyle}>
                  <option value="">All Companies</option>
                  <option>Nectera Holdings</option>
                  <option>Xtract Environmental Services</option>
                  <option>Bug Control Specialist</option>
                  <option>Lush Green Landscapes</option>
                </select>
                </div>
              </div>
              <div>
                <label style={labelStyle}>Notes</label>
                <textarea value={lightTaskForm.notes} onChange={e => setLightTaskForm(f => ({ ...f, notes: e.target.value }))} placeholder="Additional details..." style={{ ...inputStyle, minHeight: '80px', resize: 'vertical' }} />
              </div>
              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
                <button onClick={() => { setShowLightTaskModal(false); setEditingLightTask(null); setLightTaskForm({ name: '', assignedTo: '', dueDate: '', priority: 'Medium', company: '', status: 'Not Started', notes: '', recurrence: 'none' }) }} style={{ padding: '0.5rem 1rem', borderRadius: '4px', border: '1px solid #e0d8cc', background: theme === 'dark' ? '#1e1e1e' : 'white', cursor: 'pointer', fontSize: '0.85rem' }}>Cancel</button>
                <button onClick={() => saveLightTask(lightTaskForm)} disabled={!lightTaskForm.name} style={{ padding: '0.5rem 1.25rem', borderRadius: '8px', border: 'none', background: '#0f0e0d', color: 'white', cursor: 'pointer', transition: 'transform 0.15s, opacity 0.15s', fontSize: '0.85rem', fontWeight: '500', opacity: !lightTaskForm.name ? 0.5 : 1 }}>
                  {editingLightTask !== null ? 'Save Changes' : 'Add Task'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showLightTaskModal && (
        <div style={{ position: 'fixed', inset: 0, background: theme === 'dark' ? 'rgba(0,0,0,0.7)' : 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', borderRadius: '8px', padding: '1.5rem', width: '480px', maxWidth: '100%', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.1rem' }}>{editingLightTask !== null ? 'Edit Task' : 'Add Task'}</h2>
              <button onClick={() => { setShowLightTaskModal(false); setEditingLightTask(null); setLightTaskForm({ name: '', assignedTo: '', dueDate: '', priority: 'Medium', company: '', status: 'Not Started', notes: '', recurrence: 'none' }) }} style={{ background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer', color: '#8a8070' }}>X</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={labelStyle}>Task Name *</label>
                <input value={lightTaskForm.name} onChange={e => setLightTaskForm(f => ({ ...f, name: e.target.value }))} placeholder="What needs to be done?" style={inputStyle} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={labelStyle}>Assigned To</label>
                  <div style={{ position: 'relative' }}>
                    <input value={lightTaskForm.assignedTo} onChange={e => setLightTaskForm(f => ({ ...f, assignedTo: e.target.value }))} onFocus={e => e.target.setAttribute('data-open', 'true')} onBlur={e => setTimeout(() => e.target.removeAttribute('data-open'), 150)} placeholder="Name..." style={inputStyle} autoComplete="off" />
                    {lightTaskForm.assignedTo && userList.filter(u => u.name.toLowerCase().includes(lightTaskForm.assignedTo.toLowerCase()) && u.name.toLowerCase() !== lightTaskForm.assignedTo.toLowerCase()).length > 0 && (
                      <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: theme === 'dark' ? '#2a2825' : 'white', borderRadius: '8px', boxShadow: '0 4px 16px rgba(0,0,0,0.15)', border: theme === 'dark' ? '1px solid #444' : '1px solid #e0d8cc', zIndex: 20, maxHeight: '150px', overflowY: 'auto' }}>
                        {userList.filter(u => u.name.toLowerCase().includes(lightTaskForm.assignedTo.toLowerCase()) && u.name.toLowerCase() !== lightTaskForm.assignedTo.toLowerCase()).map(u => (
                          <div key={u.id} onMouseDown={e => { e.preventDefault(); setLightTaskForm(f => ({ ...f, assignedTo: u.name })) }} style={{ padding: '0.5rem 0.75rem', cursor: 'pointer', fontSize: '0.82rem', color: theme === 'dark' ? '#e8e2d9' : '#1a1814', borderBottom: theme === 'dark' ? '1px solid #333' : '1px solid #f0ece4' }}>{u.name}</div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <div>
                  <label style={labelStyle}>Due Date</label>
                  <input type="date" value={lightTaskForm.dueDate} onChange={e => setLightTaskForm(f => ({ ...f, dueDate: e.target.value }))} style={inputStyle} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={labelStyle}>Priority</label>
                  <select value={lightTaskForm.priority} onChange={e => setLightTaskForm(f => ({ ...f, priority: e.target.value }))} style={inputStyle}>
                    <option>High</option>
                    <option>Medium</option>
                    <option>Low</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Status</label>
                  <select value={lightTaskForm.status} onChange={e => setLightTaskForm(f => ({ ...f, status: e.target.value }))} style={inputStyle}>
                    <option>Not Started</option>
                    <option>In Progress</option>
                    <option>Blocked</option>
                    <option>Complete</option>
                  </select>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={labelStyle}>Repeat</label>
                  <select value={lightTaskForm.recurrence || 'none'} onChange={e => setLightTaskForm(f => ({ ...f, recurrence: e.target.value }))} style={inputStyle}>
                    <option value="none">No repeat</option>
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Company</label>
                <select value={lightTaskForm.company} onChange={e => setLightTaskForm(f => ({ ...f, company: e.target.value }))} style={inputStyle}>
                  <option value="">All Companies</option>
                  <option>Nectera Holdings</option>
                  <option>Xtract Environmental Services</option>
                  <option>Bug Control Specialist</option>
                  <option>Lush Green Landscapes</option>
                </select>
                </div>
              </div>
              <div>
                <label style={labelStyle}>Notes</label>
                <textarea value={lightTaskForm.notes} onChange={e => setLightTaskForm(f => ({ ...f, notes: e.target.value }))} placeholder="Additional details..." style={{ ...inputStyle, minHeight: '80px', resize: 'vertical' }} />
              </div>
              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
                <button onClick={() => { setShowLightTaskModal(false); setEditingLightTask(null); setLightTaskForm({ name: '', assignedTo: '', dueDate: '', priority: 'Medium', company: '', status: 'Not Started', notes: '', recurrence: 'none' }) }} style={{ padding: '0.5rem 1rem', borderRadius: '4px', border: '1px solid #e0d8cc', background: theme === 'dark' ? '#1e1e1e' : 'white', cursor: 'pointer', fontSize: '0.85rem' }}>Cancel</button>
                <button onClick={() => saveLightTask(lightTaskForm)} disabled={!lightTaskForm.name} style={{ padding: '0.5rem 1.25rem', borderRadius: '8px', border: 'none', background: '#0f0e0d', color: 'white', cursor: 'pointer', transition: 'transform 0.15s, opacity 0.15s', fontSize: '0.85rem', fontWeight: '500', opacity: !lightTaskForm.name ? 0.5 : 1 }}>
                  {editingLightTask !== null ? 'Save Changes' : 'Add Task'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Quick Add FAB */}
      {!isGuest && !aiOpen && (
        <div style={{ position: 'fixed', bottom: isMobile ? '1rem' : '1.5rem', right: isMobile ? '4.5rem' : '5rem', zIndex: 490 }}>
          {quickAddOpen && (
            <div style={{ position: 'absolute', bottom: '52px', right: 0, background: theme === 'dark' ? '#1e1e1e' : 'white', borderRadius: '12px', boxShadow: '0 4px 24px rgba(0,0,0,0.15)', padding: '0.4rem', display: 'flex', flexDirection: 'column', gap: '0.15rem', minWidth: '160px' }}>
              <button onClick={() => { setQuickAddOpen(false); setLightTaskForm({ name: '', assignedTo: '', dueDate: '', priority: 'Medium', company: '', status: 'Not Started', notes: '', recurrence: 'none' }); setEditingLightTask(null); setShowLightTaskModal(true) }} style={{ background: 'none', border: 'none', padding: '0.55rem 0.75rem', cursor: 'pointer', fontSize: '0.82rem', color: theme === 'dark' ? '#d4cfc6' : '#1a1814', borderRadius: '8px', textAlign: 'left', display: 'flex', alignItems: 'center', gap: '0.5rem' }} onMouseEnter={e => e.target.style.background = theme === 'dark' ? '#2a2825' : '#f5f1ea'} onMouseLeave={e => e.target.style.background = 'transparent'}>
                <svg width="16" height="16" viewBox="0 0 18 18" fill="none"><rect x="2" y="1" width="14" height="16" rx="2" fill="#c9a84c" opacity="0.7"/><path d="M6 9L8.5 11.5L13 6" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg> New Task
              </button>
              <button onClick={() => { setQuickAddOpen(false); setPage('notes'); const co = selectedNoteCompany || 'Nectera Holdings'; const newNote = { id: Date.now().toString(), title: '', content: '', createdAt: new Date().toISOString(), pinned: false }; const updated = { ...notes, [co]: [newNote, ...(notes[co] || [])] }; setNotes(updated); setSelectedNoteId(newNote.id); setNoteEditTitle(''); setNoteEditContent(''); fetch('/api/notes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ company: co, notes: updated[co] }) }).catch(() => {}) }} style={{ background: 'none', border: 'none', padding: '0.55rem 0.75rem', cursor: 'pointer', fontSize: '0.82rem', color: theme === 'dark' ? '#d4cfc6' : '#1a1814', borderRadius: '8px', textAlign: 'left', display: 'flex', alignItems: 'center', gap: '0.5rem' }} onMouseEnter={e => e.target.style.background = theme === 'dark' ? '#2a2825' : '#f5f1ea'} onMouseLeave={e => e.target.style.background = 'transparent'}>
                <svg width="16" height="16" viewBox="0 0 18 18" fill="none"><rect x="2" y="1" width="12" height="16" rx="2" fill="#6b6560" opacity="0.7"/><rect x="5" y="1" width="12" height="16" rx="2" fill="#6b6560"/><rect x="7.5" y="5" width="7" height="1.5" rx="0.75" fill="#fff" opacity="0.9"/><rect x="7.5" y="8.5" width="5" height="1.5" rx="0.75" fill="#fff" opacity="0.6"/><rect x="7.5" y="12" width="6" height="1.5" rx="0.75" fill="#fff" opacity="0.4"/></svg> New Note
              </button>
              <button onClick={() => { setQuickAddOpen(false); setPage('calendar') }} style={{ background: 'none', border: 'none', padding: '0.55rem 0.75rem', cursor: 'pointer', fontSize: '0.82rem', color: theme === 'dark' ? '#d4cfc6' : '#1a1814', borderRadius: '8px', textAlign: 'left', display: 'flex', alignItems: 'center', gap: '0.5rem' }} onMouseEnter={e => e.target.style.background = theme === 'dark' ? '#2a2825' : '#f5f1ea'} onMouseLeave={e => e.target.style.background = 'transparent'}>
                <svg width="16" height="16" viewBox="0 0 18 18" fill="none"><rect x="1" y="3" width="16" height="14" rx="2" fill="#6b6560" opacity="0.7"/><rect x="1" y="3" width="16" height="5" rx="2" fill="#6b6560"/><rect x="5" y="1" width="2" height="4" rx="1" fill="#3a3530"/><rect x="11" y="1" width="2" height="4" rx="1" fill="#3a3530"/><rect x="4" y="11" width="2.5" height="2.5" rx="0.5" fill="#fff" opacity="0.8"/><rect x="7.75" y="11" width="2.5" height="2.5" rx="0.5" fill="#fff" opacity="0.5"/></svg> New Event
              </button>
            </div>
          )}
          <button onClick={() => setQuickAddOpen(!quickAddOpen)} style={{ width: '42px', height: '42px', borderRadius: '50%', background: '#c9a84c', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 12px rgba(201,168,76,0.4)', transition: 'transform 0.2s', transform: quickAddOpen ? 'rotate(45deg)' : 'none' }}>
            <svg width="18" height="18" viewBox="0 0 16 16" fill="none"><path d="M8 2V14M2 8H14" stroke="#0f0e0d" strokeWidth="2" strokeLinecap="round"/></svg>
          </button>
        </div>
      )}

      {/* AI Chat Bubble */}
      {!isGuest && (
        <div style={{ position: 'fixed', bottom: isMobile ? '1rem' : '1.5rem', right: isMobile ? '1rem' : '1.5rem', zIndex: 500, display: (activeCommentProject || (page === 'notes' && selectedNoteId)) ? 'none' : 'block' }}>
          {aiOpen && (
            <div style={noraExpanded ? { position: 'fixed', inset: 0, zIndex: 300, background: theme === 'dark' ? '#1e1e1e' : 'white', display: 'flex', flexDirection: 'column', overflow: 'hidden' } : { position: 'absolute', bottom: '60px', right: 0, ...(noraExpanded ? { position: 'fixed', inset: 0, zIndex: 300, width: '100%', maxHeight: '100%', borderRadius: 0 } : { width: isMobile ? 'calc(100vw - 2rem)' : '380px', maxHeight: '520px', borderRadius: '16px' }), background: theme === 'dark' ? '#1e1e1e' : 'white', boxShadow: '0 8px 40px rgba(0,0,0,0.18)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              {/* Header */}
              <div style={{ background: '#0f0e0d', padding: '0.9rem 1.1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: '#c9a84c', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: '700', color: theme === 'dark' ? '#e8e2d9' : '#0f0e0d' }}>N</div>
                  <div>
                    <div style={{ color: '#f5f1ea', fontSize: '0.88rem', fontWeight: '600' }}>Nora</div>
                    <div style={{ color: '#8a8070', fontSize: '0.65rem' }}>Nectera AI Assistant</div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <button onClick={() => { fetch('/api/memory?userId=' + currentUser?.id).then(r => r.json()).then(d => setNoraMemories(d.memories || [])); setShowMemoryPanel(!showMemoryPanel) }} style={{ background: showMemoryPanel ? '#c9a84c' : 'none', border: 'none', color: showMemoryPanel ? '#0f0e0d' : '#8a8070', cursor: 'pointer', padding: '0.2rem 0.35rem', display: 'flex', alignItems: 'center', fontSize: '0.8rem', lineHeight: 1, borderRadius: '4px', transition: 'all 0.15s' }} title="Nora's Memory">🧠</button>
                  <button onClick={function() { setNoraExpanded(!noraExpanded) }} style={{ background: 'none', border: 'none', color: '#f5f1ea', cursor: 'pointer', padding: '0.2rem', display: 'flex', alignItems: 'center', fontSize: '1.1rem', lineHeight: 1 }}>{noraExpanded ? '⊖' : '⊕'}</button>
                  <button onClick={function() { setAiOpen(false); setNoraExpanded(false) }} style={{ background: 'none', border: 'none', color: '#8a8070', cursor: 'pointer', fontSize: '1rem' }}>✕</button>
                </div>
              </div>
              {/* Memory Panel */}
              {showMemoryPanel && <div style={{ background: theme === 'dark' ? '#1a1a1a' : '#faf8f4', borderBottom: theme === 'dark' ? '1px solid #333' : '1px solid #e8e2d9', padding: '0.75rem 1rem', maxHeight: '200px', overflowY: 'auto' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <span style={{ fontSize: '0.75rem', fontWeight: 600, color: theme === 'dark' ? '#e8e2d9' : '#1a1814' }}>🧠 Nora's Memory</span>
                  {noraMemories.length > 0 && <button onClick={() => { fetch('/api/memory', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: currentUser?.id, action: 'clear' }) }).then(() => setNoraMemories([])) }} style={{ fontSize: '0.65rem', color: '#b85c38', background: 'none', border: 'none', cursor: 'pointer' }}>Clear all</button>}
                </div>
                {noraMemories.length === 0 ? <div style={{ fontSize: '0.72rem', color: '#8a8070', fontStyle: 'italic' }}>No memories yet. Nora will remember key details from your conversations.</div> : noraMemories.map((m, idx) => <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem', padding: '0.3rem 0', borderBottom: idx < noraMemories.length - 1 ? '1px solid #ede8df' : 'none' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: '0.72rem', color: theme === 'dark' ? '#e8e2d9' : '#1a1814', lineHeight: 1.4 }}>{m.fact}</div>
                    <div style={{ fontSize: '0.6rem', color: '#a89f91', marginTop: '0.1rem' }}>{m.date}</div>
                  </div>
                  <button onClick={() => { fetch('/api/memory', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: currentUser?.id, action: 'delete', memoryIndex: idx }) }).then(r => r.json()).then(d => setNoraMemories(d.memories || [])) }} style={{ fontSize: '0.65rem', color: '#b85c38', background: 'none', border: 'none', cursor: 'pointer', flexShrink: 0, padding: '0.1rem' }}>✕</button>
                </div>)}
              </div>}
              {/* Messages */}
              <div style={{ flex: 1, overflowY: 'auto', background: theme === 'dark' ? '#121212' : 'transparent', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem', maxHeight: noraExpanded ? 'none' : '360px' }}>
                {aiMessages.map((msg, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start' }}>
                    <div style={{ maxWidth: '85%', padding: msg.role === 'action' ? '0.75rem 0.9rem' : '0.6rem 0.85rem', borderRadius: msg.role === 'user' ? '12px 12px 2px 12px' : '12px 12px 12px 2px', border: msg.role === 'action' ? (theme === 'dark' ? '1px solid #333' : '1px solid #e0d8cc') : 'none', boxShadow: msg.role === 'action' ? '0 1px 4px rgba(0,0,0,0.06)' : 'none', background: msg.role === 'user' ? '#0f0e0d' : msg.role === 'action' ? (theme === 'dark' ? '#1e1e1e' : '#ffffff') : (theme === 'dark' ? '#2a2825' : '#f4f0e8'), color: msg.role === 'user' ? '#f5f1ea' : msg.role === 'action' ? '#1a1814' : '#1a1814', fontSize: '0.82rem', lineHeight: 1.5 }}>
                      {msg.role === 'action' ? <div style={{ padding: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.6rem', paddingBottom: '0.5rem', borderBottom: theme === 'dark' ? '1px solid #333' : '1px solid #e8e2d9' }}>
                            <span style={{ fontSize: '1rem' }}>{msg.actionType === 'calendar_create' ? '📅' : msg.actionType === 'task_create' ? '✅' : msg.actionType === 'note_create' ? '📝' : '💬'}</span>
                            <span style={{ fontWeight: 600, fontSize: '0.8rem', color: theme === 'dark' ? '#e8e2d9' : '#1a1814' }}>{msg.actionType === 'calendar_create' ? 'New Calendar Event' : msg.actionType === 'task_create' ? 'New Task' : msg.actionType === 'note_create' ? 'New Note' : 'Send Message'}</span>
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                          {Object.entries(msg.actionData).filter(([,v]) => v).map(([k,v]) => {
                            const labels = { name: 'Task', title: 'Title', date: 'Date', time: 'Time', dueDate: 'Due Date', companyKey: 'Company', company: 'Company', lead: 'Assigned To', status: 'Status', priority: 'Priority', notes: 'Notes', content: 'Content', recipientName: 'To', text: 'Message' }
                            const vals = { nectera: 'Nectera Holdings', xtract: 'Xtract Environmental', bcs: 'Bug Control Specialist', lush: 'Lush Green Landscapes' }
                            const displayVal = k === 'companyKey' ? (vals[v] || String(v)) : String(v)
                            return <div key={k} style={{ display: 'flex', gap: '0.5rem', fontSize: '0.75rem', lineHeight: 1.4 }}><span style={{ color: '#8a8070', minWidth: '5rem', flexShrink: 0 }}>{labels[k] || k}</span><span style={{ color: theme === 'dark' ? '#e8e2d9' : '#1a1814', fontWeight: 500 }}>{displayVal}</span></div>
                          })}
                          </div>
                          {msg.done === 'loading' && <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.7rem', fontSize: '0.75rem', color: '#8a8070' }}><span style={{ display: 'inline-block', width: '0.75rem', height: '0.75rem', border: '2px solid #e0d8cc', borderTopColor: '#4a6741', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />Executing...</div>}
                          {!msg.done && <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.7rem', paddingTop: '0.5rem', borderTop: theme === 'dark' ? '1px solid #333' : '1px solid #e8e2d9' }}>
                            <button onClick={async () => {
                              setAiMessages(p => p.map((m, j) => j === i ? { ...m, done: 'loading' } : m))
                              const a = { type: msg.actionType, data: msg.actionData }
                              try {
                                if (a.type === 'calendar_create') {
                                  await fetch('/api/calendar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'create', title: a.data.title, date: a.data.date, time: a.data.time || '', company: a.data.company || '', notes: a.data.notes || '', createdBy: currentUser?.name || '' }) })
                                  fetch('/api/calendar').then(r => r.json()).then(d => setCalendarEvents(Array.isArray(d) ? d : d.events || []))
                                } else if (a.type === 'task_create') {
                                  await fetch('/api/tasks/create', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ companyKey: a.data.companyKey || 'nectera', name: a.data.name, lead: a.data.lead || '', status: a.data.status || 'Not Started', priority: a.data.priority || 'Medium', dueDate: a.data.dueDate || '', notes: a.data.notes || '' }) })
                                  fetch('/api/tasks?company=all').then(r => r.json()).then(d => setTasks(d.tasks || []))
                                } else if (a.type === 'note_create') {
                                  const co = a.data.company || 'Nectera Holdings'
                                  const cur = notes[co] || []
                                  const nn = { id: Date.now(), title: a.data.title, content: a.data.content || '', date: new Date().toISOString().split('T')[0] }
                                  await fetch('/api/notes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ company: co, notes: [nn, ...cur] }) })
                                  setNotes(p => ({ ...p, [co]: [nn, ...cur] }))
                                } else if (a.type === 'message_send') {
                                  const rec = employees.find(e => e.name.toLowerCase().includes(a.data.recipientName.toLowerCase()))
                                  if (rec) {
                                    const convos = await fetch('/api/messages?action=conversations&userId=' + currentUser.id).then(r => r.json())
                                    const ex = convos.find(c => c.members.includes(String(rec.id)) && c.members.includes(String(currentUser.id)))
                                    if (ex) await fetch('/api/messages', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'send_message', convoId: ex.id, senderId: currentUser.id, senderName: currentUser.name, text: a.data.text }) })
                                  }
                                }
                                setAiMessages(p => p.map((m, j) => j === i ? { ...m, done: 'confirmed' } : m))
                                setAiMessages(p => [...p, { role: 'assistant', content: '✓ Done! Action completed successfully.\n\n—Nora' }])
                              } catch(err) {
                                setAiMessages(p => p.map((m, j) => j === i ? { ...m, done: 'error' } : m))
                                setAiMessages(p => [...p, { role: 'assistant', content: 'Sorry, there was an error. Please try again.\n\n—Nora' }])
                              }
                            }} style={{ padding: '0.4rem 1.2rem', borderRadius: '6px', border: 'none', background: '#4a6741', color: 'white', fontSize: '0.75rem', cursor: 'pointer', fontWeight: 600, transition: 'opacity 0.15s' }}>✓ Confirm</button>
                            <button onClick={() => {
                              setAiMessages(p => p.map((m, j) => j === i ? { ...m, done: 'cancelled' } : m))
                              setAiMessages(p => [...p, { role: 'assistant', content: 'No problem, cancelled that action.\n\n—Nora' }])
                            }} style={{ padding: '0.4rem 1.2rem', borderRadius: '6px', border: theme === 'dark' ? '1px solid #333' : '1px solid #e0d8cc', background: 'transparent', color: '#8a8070', fontSize: '0.75rem', cursor: 'pointer', fontWeight: 500, transition: 'opacity 0.15s' }}>✗ Cancel</button>
                          </div>}
                          {msg.done === 'confirmed' && <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginTop: '0.6rem', paddingTop: '0.5rem', borderTop: theme === 'dark' ? '1px solid #333' : '1px solid #e8e2d9', fontSize: '0.75rem', color: '#4a6741', fontWeight: 500 }}><span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '1rem', height: '1rem', borderRadius: '50%', background: '#4a6741', color: 'white', fontSize: '0.6rem' }}>✓</span> Action completed</div>}
                          {msg.done === 'cancelled' && <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginTop: '0.6rem', paddingTop: '0.5rem', borderTop: theme === 'dark' ? '1px solid #333' : '1px solid #e8e2d9', fontSize: '0.75rem', color: '#8a8070' }}>Cancelled</div>}
                          {msg.done === 'error' && <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginTop: '0.6rem', paddingTop: '0.5rem', borderTop: theme === 'dark' ? '1px solid #333' : '1px solid #e8e2d9', fontSize: '0.75rem', color: '#b85c38' }}>⚠ Error — try again</div>}
                        </div> : msg.role === 'assistant' ? renderMarkdown(msg.content) : msg.content}
                    </div>
                  </div>
                ))}
                {aiLoading && (
                  <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
                    <div style={{ padding: '0.6rem 0.85rem', borderRadius: '12px 12px 12px 2px', background: theme === 'dark' ? '#2a2825' : '#f4f0e8', fontSize: '0.82rem', color: '#8a8070' }}>Thinking...</div>
                  </div>
                )}
              </div>
              {/* Input */}
              <div style={{ padding: '0.75rem', borderTop: '1px solid #f0ece0', display: 'flex', gap: '0.5rem' }}>
                <input
                  value={aiInput}
                  onChange={e => setAiInput(e.target.value)}
                  onKeyDown={async e => {
                    if (e.key === 'Enter' && aiInput.trim() && !aiLoading) {
                      const userMsg = { role: 'user', content: aiInput.trim() }
                      const newMessages = [...aiMessages, userMsg]
                      setAiMessages(newMessages)
                      setAiInput('')
                      setAiLoading(true)
                      try {
                        const context = {
                          financials: data.map(s => s.company + ': Revenue $' + getMetric(s.report, 'Total Income').toLocaleString() + ', Expenses $' + getMetric(s.report, 'Total Expenses').toLocaleString() + ', Net $' + getMetric(s.report, 'Net Income').toLocaleString()).join(' | '),
                          projects: tasks.slice(0, 30).map(t => t.name + ' (' + t.company + ') - ' + t.status + (t.dueDate ? ' due ' + t.dueDate : '')).join(', '),
                          tasks: lightTasks.slice(0, 20).map(t => t.name + ' - ' + t.status + (t.assignedTo ? ' assigned to ' + t.assignedTo : '') + (t.dueDate ? ' due ' + t.dueDate : '')).join(', '),
                          team: employees.map(e => e.name + ' (' + e.role + ', ' + e.company + ')').join(', '),
                          notes: Object.entries(notes).map(([co, ns]) => co + ': ' + (ns || []).map(n => n.title).join(', ')).join(' | '),
                          calendar: calendarEvents.map(e => e.title + ' on ' + e.date + (e.company ? ' (' + e.company + ')' : '')).join(', '),
                        }
                        const apiMessages = newMessages.filter(m => m.role === 'user' || (m.role === 'assistant' && newMessages.indexOf(m) > 0)).map(m => ({ role: m.role, content: m.content }))
                        const res = await fetch('/api/ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: apiMessages, context, userId: currentUser?.id }) })
                        const d = await res.json()
                        setAiMessages(prev => {
                          let content = d.reply
                          let actionData = d.action || null
                          if (!actionData) {
                            const am = content.match(/\[ACTION:(\w+):(\{.*\})\]/)
                            if (am) { try { actionData = { type: am[1], data: JSON.parse(am[2]) }; content = content.replace(am[0], '').trim() } catch(e) {} }
                          }
                          const msgs = [...prev, { role: 'assistant', content }]
                          if (actionData) msgs.push({ role: 'action', actionType: actionData.type, actionData: actionData.data })
                          return msgs
                        })
                      } catch(err) {
                        setAiMessages(prev => [...prev, { role: 'assistant', content: 'Sorry, I ran into an error. Please try again.' }])
                      }
                      setAiLoading(false)
                    }
                  }}
                  placeholder="Ask Nora anything..."
                  style={{ flex: 1, padding: '0.5rem 0.75rem', borderRadius: '8px', border: theme === 'dark' ? '1px solid #333' : '1px solid #e0d8cc', fontSize: '0.82rem', outline: 'none', fontFamily: 'inherit', color: '#1a1814' }}
                />
                <button onClick={function() {
                  if (isListening) {
                    window._noraRecognition && window._noraRecognition.stop()
                    setIsListening(false)
                    return
                  }
                  var SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
                  if (!SpeechRecognition) { alert('Speech recognition not supported in this browser'); return }
                  var recognition = new SpeechRecognition()
                  window._noraRecognition = recognition
                  recognition.continuous = false
                  recognition.interimResults = true
                  recognition.lang = 'en-US'
                  recognition.onresult = function(event) {
                    var transcript = ''
                    for (var i = 0; i < event.results.length; i++) {
                      transcript += event.results[i][0].transcript
                    }
                    setAiInput(transcript)
                  }
                  recognition.onend = function() { setIsListening(false) }
                  recognition.onerror = function() { setIsListening(false) }
                  recognition.start()
                  setIsListening(true)
                }} style={{ background: isListening ? '#b85c38' : 'none', border: isListening ? 'none' : '1px solid #e0d8cc', borderRadius: '8px', cursor: 'pointer', padding: '0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="5.5" y="1" width="5" height="9" rx="2.5" fill={isListening ? '#fff' : '#8a8070'}/><path d="M3 7.5C3 10.26 5.24 12.5 8 12.5C10.76 12.5 13 10.26 13 7.5" stroke={isListening ? '#fff' : '#8a8070'} strokeWidth="1.5" strokeLinecap="round"/><line x1="8" y1="12.5" x2="8" y2="15" stroke={isListening ? '#fff' : '#8a8070'} strokeWidth="1.5" strokeLinecap="round"/></svg>
                </button>
                <button onClick={async () => {
                  if (!aiInput.trim() || aiLoading) return
                  const userMsg = { role: 'user', content: aiInput.trim() }
                  const newMessages = [...aiMessages, userMsg]
                  setAiMessages(newMessages)
                  setAiInput('')
                  setAiLoading(true)
                  try {
                    const context = {
                      financials: data.map(s => s.company + ': Revenue $' + getMetric(s.report, 'Total Income').toLocaleString() + ', Expenses $' + getMetric(s.report, 'Total Expenses').toLocaleString() + ', Net $' + getMetric(s.report, 'Net Income').toLocaleString()).join(' | '),
                      projects: tasks.slice(0, 30).map(t => t.name + ' (' + t.company + ') - ' + t.status + (t.dueDate ? ' due ' + t.dueDate : '')).join(', '),
                      tasks: lightTasks.slice(0, 20).map(t => t.name + ' - ' + t.status + (t.assignedTo ? ' assigned to ' + t.assignedTo : '') + (t.dueDate ? ' due ' + t.dueDate : '')).join(', '),
                      team: employees.map(e => e.name + ' (' + e.role + ', ' + e.company + ')').join(', '),
                      notes: Object.entries(notes).map(([co, ns]) => co + ': ' + (ns || []).map(n => n.title).join(', ')).join(' | '),
                      calendar: calendarEvents.map(e => e.title + ' on ' + e.date + (e.company ? ' (' + e.company + ')' : '')).join(', '),
                    }
                    const apiMessages = newMessages.filter(m => m.role === 'user' || (m.role === 'assistant' && newMessages.indexOf(m) > 0)).map(m => ({ role: m.role, content: m.content }))
                    const res = await fetch('/api/ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: apiMessages, context, userId: currentUser?.id }) })
                    const d = await res.json()
                    setAiMessages(prev => {
                          let content = d.reply
                          let actionData = d.action || null
                          if (!actionData) {
                            const am = content.match(/\[ACTION:(\w+):(\{.*\})\]/)
                            if (am) { try { actionData = { type: am[1], data: JSON.parse(am[2]) }; content = content.replace(am[0], '').trim() } catch(e) {} }
                          }
                          const msgs = [...prev, { role: 'assistant', content }]
                          if (actionData) msgs.push({ role: 'action', actionType: actionData.type, actionData: actionData.data })
                          return msgs
                        })
                  } catch(err) {
                    setAiMessages(prev => [...prev, { role: 'assistant', content: 'Sorry, I ran into an error. Please try again.' }])
                  }
                  setAiLoading(false)
                }} style={{ padding: '0.5rem 0.75rem', borderRadius: '8px', border: 'none', background: '#0f0e0d', color: 'white', cursor: 'pointer', fontSize: '0.82rem', fontWeight: '500', opacity: aiLoading ? 0.5 : 1 }}>↑</button>
              </div>
            </div>
          )}
          {/* Bubble button */}
          <button onClick={() => setAiOpen(!aiOpen)} style={{ width: '52px', height: '52px', borderRadius: '50%', background: '#0f0e0d', border: '2px solid #c9a84c', color: '#c9a84c', fontSize: '1.3rem', cursor: 'pointer', boxShadow: '0 4px 16px rgba(0,0,0,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'transform 0.2s', fontWeight: '700', fontFamily: "'DM Serif Display', serif" }}>
            {aiOpen ? '✕' : 'N'}
          </button>
        </div>
      )}

      {confirmDelete && (
        <div style={{ position: 'fixed', inset: 0, background: theme === 'dark' ? 'rgba(0,0,0,0.7)' : 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', borderRadius: '8px', padding: '1.75rem', width: '400px', maxWidth: '90vw' }}>
            <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1rem' }}>Delete Task?</h3>
            <p style={{ color: '#8a8070', fontSize: '0.85rem', marginBottom: '1.5rem' }}>
              "{confirmDelete.name}" will be permanently removed from the spreadsheet. This cannot be undone.
            </p>
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
              <button onClick={() => setConfirmDelete(null)} style={{ padding: '0.5rem 1rem', borderRadius: '4px', border: '1px solid #e0d8cc', background: theme === 'dark' ? '#1e1e1e' : 'white', cursor: 'pointer', fontSize: '0.85rem' }}>Cancel</button>
              <button onClick={() => handleDelete(confirmDelete)} style={{ padding: '0.5rem 1.25rem', borderRadius: '4px', border: 'none', background: '#b85c38', color: 'white', cursor: 'pointer', fontSize: '0.85rem', fontWeight: '500' }}>Delete</button>
            </div>
          </div>
        </div>
      )}

      {reportModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', borderRadius: '8px', width: '700px', maxWidth: '100%', maxHeight: '85vh', display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1.25rem 1.5rem', borderBottom: theme === 'dark' ? '1px solid #333' : '1px solid #e0d8cc' }}>
              <div>
                <div style={{ fontWeight: '600', fontSize: '1rem' }}>{reportData ? reportData.title : '...'}</div>
                <div style={{ fontSize: '0.75rem', color: '#8a8070' }}>{reportData ? reportData.company : ''} · {selectedYear}</div>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                {reportData && <button onClick={exportReportPDF} style={{ padding: '0.3rem 0.6rem', borderRadius: '4px', border: '1px solid #e0d8cc', background: theme === 'dark' ? '#1e1e1e' : 'white', fontSize: '0.75rem', cursor: 'pointer', color: theme === 'dark' ? '#d4cfc6' : '#3a3530', display: 'flex', alignItems: 'center', gap: '0.35rem' }}><svg width="15" height="15" viewBox="0 0 16 16" fill="none" style={{display:"block",flexShrink:0}}><rect x="2" y="1" width="9" height="12" rx="1.5" fill="#6b6560" opacity="0.7"/><rect x="4" y="1" width="9" height="12" rx="1.5" fill="#6b6560"/><rect x="9" y="1" width="4" height="4" rx="0" fill="#3a3530" opacity="0.4"/><rect x="6" y="7" width="5" height="1" rx="0.5" fill="#f4f0e8" opacity="0.9"/><rect x="6" y="9.5" width="3" height="1" rx="0.5" fill="#f4f0e8" opacity="0.6"/><circle cx="12" cy="12" r="3.5" fill="#c9a84c"/><path d="M12 10.5 L12 13.5 M10.5 12 L13.5 12" stroke="#0f0e0d" strokeWidth="1.2" strokeLinecap="round"/></svg></button>}
                <button onClick={() => { setReportModal(null); setReportData(null) }} style={{ background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer', color: '#8a8070' }}>X</button>
              </div>
            </div>
            <div style={{ overflowY: 'auto', padding: '1rem 1.5rem' }}>
              {loadingReport && <p style={{ color: '#8a8070', textAlign: 'center', padding: '2rem' }}>Loading report...</p>}
              {reportData && reportData.rows && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.1rem' }}>
                  {reportData.rows.map((row, i) => (
                    <div key={i} style={{
                      display: 'flex', justifyContent: 'space-between', padding: '0.3rem 0.5rem',
                      paddingLeft: (0.5 + (row.depth || 0) * 1.25) + 'rem',
                      borderRadius: '3px',
                      background: row.isHeader ? '#f5f1ea' : row.isTotal ? '#f0ece0' : 'transparent',
                      fontWeight: row.isTotal || row.isHeader ? '600' : '400',
                      fontSize: row.isHeader ? '0.7rem' : '0.82rem',
                      textTransform: row.isHeader ? 'uppercase' : 'none',
                      letterSpacing: row.isHeader ? '0.06em' : 'normal',
                      borderTop: row.isTotal ? '1px solid #e0d8cc' : 'none',
                      gap: '1rem',
                    }}>
                      <span style={{ color: row.isHeader ? '#8a8070' : '#0f0e0d', flex: 1 }}>{row.label}</span>
                      {row.isAging && row.isTotal && (
                        <div style={{ display: 'flex', gap: '1rem', fontSize: '0.78rem', fontWeight: '600', borderTop: '2px solid #0f0e0d', paddingTop: '0.3rem' }}>
                          <span style={{ color: '#4a6741', minWidth: '70px', textAlign: 'right' }}>${row.current.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          <span style={{ color: '#9a6a20', minWidth: '70px', textAlign: 'right' }}>${row.over30.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          <span style={{ color: '#b85c38', minWidth: '70px', textAlign: 'right' }}>${row.over60.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          <span style={{ color: '#b85c38', minWidth: '70px', textAlign: 'right' }}>${row.over90.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          <span style={{ color: '#8b0000', minWidth: '70px', textAlign: 'right' }}>${row.over91.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          <span style={{ color: theme === 'dark' ? '#e8e2d9' : '#0f0e0d', minWidth: '70px', textAlign: 'right' }}>${row.value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        </div>
                      )}
                      {row.isAging && !row.colHeaders && !row.isTotal && (
                        <div style={{ display: 'flex', gap: '1rem', fontSize: '0.78rem' }}>
                          <span style={{ color: '#4a6741', minWidth: '70px', textAlign: 'right' }}>{row.current > 0 ? '$' + row.current.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '-'}</span>
                          <span style={{ color: row.over30 > 0 ? '#9a6a20' : '#ccc', minWidth: '70px', textAlign: 'right' }}>{row.over30 > 0 ? '$' + row.over30.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '-'}</span>
                          <span style={{ color: row.over60 > 0 ? '#b85c38' : '#ccc', minWidth: '70px', textAlign: 'right' }}>{row.over60 > 0 ? '$' + row.over60.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '-'}</span>
                          <span style={{ color: row.over90 > 0 ? '#b85c38' : '#ccc', minWidth: '70px', textAlign: 'right' }}>{row.over90 > 0 ? '$' + row.over90.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '-'}</span>
                          <span style={{ color: row.over91 > 0 ? '#8b0000' : '#ccc', minWidth: '70px', textAlign: 'right' }}>{row.over91 > 0 ? '$' + row.over91.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '-'}</span>
                          <span style={{ color: theme === 'dark' ? '#e8e2d9' : '#0f0e0d', fontWeight: '600', minWidth: '70px', textAlign: 'right' }}>${row.value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        </div>
                      )}
                      {row.isAging && row.colHeaders && (
                        <div style={{ display: 'flex', gap: '1rem', fontSize: '0.68rem', color: '#8a8070', fontWeight: '600' }}>
                          <span style={{ minWidth: '70px', textAlign: 'right' }}>Current</span>
                          <span style={{ minWidth: '70px', textAlign: 'right' }}>1-30</span>
                          <span style={{ minWidth: '70px', textAlign: 'right' }}>31-60</span>
                          <span style={{ minWidth: '70px', textAlign: 'right' }}>61-90</span>
                          <span style={{ minWidth: '70px', textAlign: 'right' }}>91+</span>
                          <span style={{ minWidth: '70px', textAlign: 'right' }}>Total</span>
                        </div>
                      )}
                      {!row.isAging && row.value !== null && <span style={{ color: row.value < 0 ? '#b85c38' : '#0f0e0d', fontVariantNumeric: 'tabular-nums' }}>{row.value < 0 ? '-$' : '$'}{Math.abs(row.value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}



      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: theme === 'dark' ? '#2a2825' : '#f4f0e8', overflow: 'hidden' }}>
        {!isMobile && (
          <div style={{ padding: '0.75rem 2rem', borderBottom: '1px solid #e8e2d9', background: theme === 'dark' ? '#2a2825' : '#f4f0e8', display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
            <button onClick={() => { setPage('messages'); setDrilldown(null) }} style={{ position: 'relative', background: 'none', border: 'none', cursor: 'pointer', padding: '0.3rem', display: 'flex', alignItems: 'center' }}>
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none"><rect x="1" y="2" width="16" height="11" rx="2.5" fill="#6b6560" opacity="0.8"/><path d="M4 14 L3 17 L8 14" fill="#3a3530"/><rect x="4" y="6" width="5" height="1.5" rx="0.75" fill="#3a3530" opacity="0.9"/><rect x="4" y="9" width="8" height="1.5" rx="0.75" fill="#3a3530" opacity="0.6"/></svg>
              {unreadMessages > 0 && <span style={{ position: 'absolute', top: '-2px', right: '-2px', background: '#b85c38', color: 'white', borderRadius: '50%', width: '15px', height: '15px', fontSize: '0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '600' }}>{unreadMessages}</span>}
            </button>
            <button onClick={() => setShowNotifications(!showNotifications)} style={{ position: 'relative', background: 'none', border: 'none', cursor: 'pointer', padding: '0.3rem', display: 'flex', alignItems: 'center' }}>
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M9 1.5 C6 1.5 4 3.5 4 6.5 L4 10 L2.5 12 L15.5 12 L14 10 L14 6.5 C14 3.5 12 1.5 9 1.5Z" fill="#6b6560" opacity="0.7"/><path d="M4 10 L2.5 12 L15.5 12 L14 10Z" fill="#3a3530" opacity="0.9"/><rect x="7" y="12" width="4" height="2.5" rx="1.25" fill="#6b6560" opacity="0.6"/><circle cx="13.5" cy="4.5" r="2.5" fill="#c9a84c"/></svg>
              {(notifications.length + taskNotifications.length + notesNotifications.length + mentionNotifications.filter(n => !n.is_read).length) > 0 && <span style={{ position: 'absolute', top: '-2px', right: '-2px', background: '#b85c38', color: 'white', borderRadius: '50%', width: '15px', height: '15px', fontSize: '0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '600' }}>{notifications.length + taskNotifications.length + notesNotifications.length + mentionNotifications.filter(n => !n.is_read).length}</span>}
            </button>
            {currentUser && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginLeft: '0.5rem', paddingLeft: '0.75rem', borderLeft: '1px solid #e8e2d9' }}>
                <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: '#0f0e0d', color: '#c9a84c', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.6rem', fontWeight: '700' }}>{currentUser.name.split(' ').map(n => n[0]).join('').slice(0,2).toUpperCase()}</div>
                <span style={{ fontSize: '0.82rem', color: theme === 'dark' ? '#d4cfc6' : '#3a3530' }}>{currentUser.name}</span>
                <button onClick={handleLogout} style={{ background: 'none', border: theme === 'dark' ? '1px solid #333' : '1px solid #e0d8cc', borderRadius: '6px', color: '#8a8070', fontSize: '0.72rem', cursor: 'pointer', padding: '0.2rem 0.5rem', marginLeft: '0.25rem' }}>Sign out</button>
              </div>
            )}
          </div>
        )}
        <div style={{ flex: 1, padding: isMobile ? '4.5rem 1rem 1rem 1rem' : '2rem', overflowY: 'auto', paddingBottom: isMobile ? '1rem' : '2rem' }}>

        {drilldown && (
          <>
            <div style={{ marginBottom: '1.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                <button onClick={() => { setDrilldown(null); setDrilldownData(null) }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#8a8070', fontSize: '0.85rem', padding: 0 }}>
                  ← Back
                </button>
                <select value={selectedYear} onChange={async e => { const y = e.target.value; setSelectedYear(y); setDrilldownData(null); setLoadingDrilldown(true); const res = await fetch("/api/qb/details?company=" + drilldown + "&year=" + y); const d = await res.json(); setDrilldownData(d); setLoadingDrilldown(false); }} style={{ padding: '0.35rem 0.75rem', borderRadius: '4px', border: '1px solid #e0d8cc', background: theme === 'dark' ? '#1e1e1e' : 'white', fontSize: '0.85rem', cursor: 'pointer' }}><option value="2026">2026</option><option value="2025">2025</option><option value="2024">2024</option><option value="2023">2023</option></select>
              </div>
              <h1 style={{ fontSize: isMobile ? '1.3rem' : '1.8rem', margin: 0 }}>{drilldownData?.company || '...'}</h1>
            </div>
            {loadingDrilldown ? <p style={{ color: '#8a8070' }}>Loading details...</p> : drilldownData && (
              <>
                {(() => {
                  const dRows = drilldownData.rows || []
                  const dFindVal = (match) => { for (const r of dRows) { if (r.label && r.label.toLowerCase().includes(match.toLowerCase()) && r.value !== null) return r.value } return 0 }
                  const dRev = dFindVal('Total Income')
                  const dCOGS = dFindVal('Total Cost of Goods Sold')
                  const dGP = dRev - dCOGS
                  const dOpex = dFindVal('Total Expenses')
                  const dNet = dFindVal('Net Income') || (dGP - dOpex)
                  const dDep = dFindVal('Depreciation')
                  const dInt = dFindVal('Interest Expense')
                  const dEBITDA = dNet + dInt + dDep
                  const dGPM = dRev > 0 ? ((dGP / dRev) * 100).toFixed(1) : '0.0'
                  const dNM = dRev > 0 ? ((dNet / dRev) * 100).toFixed(1) : '0.0'
                  const dOM = dRev > 0 ? (((dGP - dOpex) / dRev) * 100).toFixed(1) : '0.0'
                  return (
                    <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)', gap: '0.75rem', marginBottom: '1.5rem' }}>
                      {[
                        { label: 'Revenue', value: dRev, isCurrency: true, color: '#4a6741' },
                        { label: 'Net Income', value: dNet, isCurrency: true, color: dNet >= 0 ? '#3d5a6e' : '#b85c38' },
                        { label: 'EBITDA', value: dEBITDA, isCurrency: true, color: '#c9a84c' },
                        { label: 'Gross Margin', value: dGPM, isCurrency: false, color: '#4a6741' },
                      ].map(function(kpi) {
                        return (
                          <div key={kpi.label} style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', borderRadius: '12px', boxShadow: theme === 'dark' ? '0 2px 12px rgba(0,0,0,0.3)' : '0 2px 12px rgba(0,0,0,0.06)', padding: '1rem', borderTop: '3px solid ' + kpi.color }}>
                            <div style={{ fontSize: '0.7rem', color: '#8a8070', marginBottom: '0.4rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{kpi.label}</div>
                            <div style={{ fontSize: isMobile ? '1.1rem' : '1.4rem', fontWeight: '600', color: parseFloat(kpi.value) < 0 ? '#b85c38' : '#0f0e0d', fontFamily: "'DM Serif Display', serif" }}>{kpi.isCurrency ? fmt(kpi.value) : kpi.value + '%'}</div>
                          </div>
                        )
                      })}
                    </div>
                  )
                })()}
                <div style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', border: 'none', borderRadius: '12px', boxShadow: '0 2px 12px rgba(0,0,0,0.06)', padding: '1.25rem', marginBottom: '1.5rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                    <div style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: '#8a8070' }}>Trend</div>
                    {periodToggle}
                  </div>
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={aggregateByPeriod(drilldownData.monthly, period)} barGap={4}>
                      <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#8a8070' }} axisLine={false} tickLine={false} />
                      <YAxis tickFormatter={fmtK} tick={{ fontSize: 10, fill: '#8a8070' }} axisLine={false} tickLine={false} />
                      <Tooltip content={<CustomTooltip />} />
                      <Bar dataKey="income" name="Revenue" fill="#4a6741" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="expenses" name="Expenses" fill="#b85c38" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', border: 'none', borderRadius: '12px', boxShadow: '0 2px 12px rgba(0,0,0,0.06)', padding: '1.25rem' }}>
                  <div style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: '#8a8070', marginBottom: '1rem' }}>P&L Breakdown (YTD)</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                    {drilldownData.rows.map((row, i) => (
                      <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.4rem 0.5rem', borderRadius: '4px', background: row.isTotal ? '#f5f1ea' : 'transparent', fontWeight: row.isTotal ? '600' : '400', fontSize: isMobile ? (row.isTotal ? '0.78rem' : '0.74rem') : (row.isTotal ? '0.85rem' : '0.82rem'), paddingLeft: (0.5 + row.depth * (isMobile ? 0.5 : 1)) + 'rem', gap: '0.5rem' }}>
                        <span style={{ color: row.isTotal ? '#0f0e0d' : '#3a3530', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1, minWidth: 0 }}>{row.label}</span>
                        <span style={{ color: row.value < 0 ? '#b85c38' : '#0f0e0d', whiteSpace: 'nowrap', flexShrink: 0 }}>{fmt(row.value)}</span>
                      </div>
                    ))}
                  </div>
                </div>
                {drilldownCashflow && drilldownCashflow.rows && drilldownCashflow.rows.length > 0 && (
                  <div style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', border: 'none', borderRadius: '12px', boxShadow: '0 2px 12px rgba(0,0,0,0.06)', padding: '1.25rem', marginTop: '1.5rem' }}>
                    <div style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: '#8a8070', marginBottom: '1rem' }}>Cash Flow Statement</div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                      {drilldownCashflow.rows.map(function(row, i) {
                        return (
                          <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.4rem 0.5rem', borderRadius: '4px', background: row.isTotal ? '#f5f1ea' : row.isHeader ? '#faf8f4' : 'transparent', fontWeight: row.isTotal || row.isHeader ? '600' : '400', fontSize: isMobile ? (row.isHeader ? '0.65rem' : row.isTotal ? '0.78rem' : '0.74rem') : (row.isHeader ? '0.7rem' : row.isTotal ? '0.85rem' : '0.82rem'), paddingLeft: (0.5 + (row.depth || 0) * (isMobile ? 0.5 : 1)) + 'rem', textTransform: row.isHeader ? 'uppercase' : 'none', letterSpacing: row.isHeader ? '0.06em' : 'normal', gap: '0.5rem' }}>
                            <span style={{ color: row.isHeader ? '#8a8070' : row.isTotal ? '#0f0e0d' : '#3a3530', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1, minWidth: 0 }}>{row.label}</span>
                            {row.value !== null && <span style={{ color: row.value < 0 ? '#b85c38' : '#0f0e0d' }}>{fmt(row.value)}</span>}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </>
        )}


        {!drilldown && page === 'home' && (() => {
          const greeting = (() => {
            const h = new Date().getHours()
            if (h < 12) return 'Good morning'
            if (h < 17) return 'Good afternoon'
            return 'Good evening'
          })()
          const today = new Date()
          const dateStr = today.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
          const totalRevenue = data.reduce((s, f) => s + getMetric(f.report, 'Total Income'), 0)
          const totalNet = data.reduce((s, f) => s + getMetric(f.report, 'Net Income'), 0)
          const activeProjects = tasks.filter(t => t.status === 'In Progress').length
          const totalProjects = tasks.length
          const openTasks = lightTasks.filter(t => t.status !== 'Complete').length
          const overdueTasks = lightTasks.filter(t => t.dueDate && new Date(t.dueDate) < today && t.status !== 'Complete').length
          const upcomingTasks = [...lightTasks].filter(t => t.status !== 'Complete' && t.dueDate).sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate)).slice(0, 5)
          const todayStr = today.toISOString().split('T')[0]
          const todayEvents = calendarEvents.filter(e => e.date === todayStr)
          const tomorrowStr = new Date(today.getTime() + 86400000).toISOString().split('T')[0]
          const tomorrowEvents = calendarEvents.filter(e => e.date === tomorrowStr)
          const urgentProjects = tasks.filter(t => t.status === 'In Progress' && t.priority === 'High')
          const cardStyle = { background: theme === 'dark' ? '#1e1e1e' : 'white', borderRadius: '14px', padding: isMobile ? '1rem' : '1.25rem', boxShadow: '0 2px 12px rgba(0,0,0,0.06)' }
          const labelStyle2 = { fontSize: '0.7rem', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#8a8070', marginBottom: '0.35rem' }
          return (
            <>
              <div style={{ marginBottom: '1.5rem' }}>
                <h1 style={{ fontSize: isMobile ? '1.5rem' : '2rem', margin: 0, color: theme === 'dark' ? '#e8e2d9' : '#0f0e0d', fontWeight: '700' }}>{greeting}, {currentUser?.name?.split(' ')[0] || 'there'}</h1>
                <p style={{ margin: '0.25rem 0 0', color: '#8a8070', fontSize: '0.9rem' }}>{dateStr}</p>
              </div>
              {!isDeveloper && (
              <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : 'repeat(4, 1fr)', gap: '0.75rem', marginBottom: '1.5rem' }}>
                <div style={{ ...cardStyle, cursor: 'pointer', borderLeft: '3px solid #4a6741' }} onClick={() => setPage('financials')}>
                  <div style={labelStyle2}>Revenue ({selectedYear})</div>
                  <div style={{ fontSize: isMobile ? '1.2rem' : '1.4rem', fontWeight: '700', color: theme === 'dark' ? '#e8e2d9' : '#0f0e0d' }}>${totalRevenue.toLocaleString()}</div>
                </div>
                <div style={{ ...cardStyle, cursor: 'pointer', borderLeft: '3px solid #2d6a9f' }} onClick={() => setPage('financials')}>
                  <div style={labelStyle2}>Net Income</div>
                  <div style={{ fontSize: isMobile ? '1.2rem' : '1.4rem', fontWeight: '700', color: theme === 'dark' ? '#e8e2d9' : '#0f0e0d' }}>${totalNet.toLocaleString()}</div>
                </div>
                <div style={{ ...cardStyle, cursor: 'pointer', borderLeft: '3px solid #c9a84c' }} onClick={() => setPage('projects')}>
                  <div style={labelStyle2}>Active Projects</div>
                  <div style={{ fontSize: isMobile ? '1.2rem' : '1.4rem', fontWeight: '700', color: theme === 'dark' ? '#e8e2d9' : '#0f0e0d' }}>{activeProjects} <span style={{ fontSize: '0.8rem', fontWeight: '400', color: '#8a8070' }}>/ {totalProjects}</span></div>
                </div>
                <div style={{ ...cardStyle, cursor: 'pointer', borderLeft: overdueTasks > 0 ? '3px solid #b85c38' : '3px solid #9a6a20' }} onClick={() => setPage('tasks')}>
                  <div style={labelStyle2}>Open Tasks</div>
                  <div style={{ fontSize: isMobile ? '1.2rem' : '1.4rem', fontWeight: '700', color: theme === 'dark' ? '#e8e2d9' : '#0f0e0d' }}>{openTasks} {overdueTasks > 0 && <span style={{ fontSize: '0.7rem', fontWeight: '600', color: '#b85c38', background: '#fde8e8', padding: '0.1rem 0.4rem', borderRadius: '20px', marginLeft: '0.25rem' }}>{overdueTasks} overdue</span>}</div>
                </div>
              </div>
              )}
              <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: '1rem', marginBottom: '1.5rem' }}>
                <div style={cardStyle}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                    <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: '600', color: theme === 'dark' ? '#e8e2d9' : '#0f0e0d' }}>Upcoming Tasks</h3>
                    <button onClick={() => setPage('tasks')} style={{ background: 'none', border: 'none', color: '#c9a84c', fontSize: '0.75rem', cursor: 'pointer', fontWeight: '500' }}>View all →</button>
                  </div>
                  {upcomingTasks.length === 0 ? (
                    <p style={{ color: '#8a8070', fontSize: '0.85rem', margin: 0 }}>No upcoming tasks — nice work!</p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                      {upcomingTasks.map((task, i) => {
                        const isOverdue = new Date(task.dueDate) < today
                        const priorityColor = task.priority === 'High' ? '#b85c38' : task.priority === 'Medium' ? '#9a6a20' : '#4a6741'
                        return (
                          <div key={i} onClick={() => setPage('tasks')} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.5rem 0', borderBottom: i < upcomingTasks.length - 1 ? '1px solid ' + (theme === 'dark' ? '#2a2825' : '#f0ece0') : 'none', cursor: 'pointer' }}>
                            <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: priorityColor, flexShrink: 0 }}></div>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontSize: '0.85rem', fontWeight: '500', color: theme === 'dark' ? '#d4cfc8' : '#1a1814', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{task.name}</div>
                              <div style={{ fontSize: '0.7rem', color: isOverdue ? '#b85c38' : '#8a8070' }}>{isOverdue ? 'Overdue — ' : ''}{new Date(task.dueDate + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}{task.assignedTo ? ' · ' + task.assignedTo : ''}</div>
                            </div>
                            <span style={{ fontSize: '0.6rem', padding: '0.1rem 0.35rem', borderRadius: '20px', background: task.status === 'Blocked' ? '#fde8e8' : task.status === 'In Progress' ? '#fdf3e0' : (theme === 'dark' ? '#2a2825' : '#f0ece0'), color: task.status === 'Blocked' ? '#b85c38' : task.status === 'In Progress' ? '#9a6a20' : '#8a8070', flexShrink: 0 }}>{task.status}</span>
                            <button onClick={(e) => { e.stopPropagation(); const idx = lightTasks.findIndex(lt => lt.name === task.name && lt.dueDate === task.dueDate); if (idx !== -1) { const updated = lightTasks.map((t, j) => j === idx ? { ...t, status: 'Complete' } : t); setLightTasks(updated); fetch('/api/lighttasks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tasks: updated }) }).catch(() => {}) } }} title="Mark complete" style={{ background: 'none', border: '1px solid ' + (theme === 'dark' ? '#333' : '#e0d8cc'), borderRadius: '50%', width: '20px', height: '20px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, padding: 0 }}>
                              <svg width="10" height="10" viewBox="0 0 12 12" fill="none"><path d="M2 6L5 9L10 3" stroke="#4a6741" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                            </button>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
                <div style={cardStyle}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                    <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: '600', color: theme === 'dark' ? '#e8e2d9' : '#0f0e0d' }}>Today’s Schedule</h3>
                    <button onClick={() => setPage('calendar')} style={{ background: 'none', border: 'none', color: '#c9a84c', fontSize: '0.75rem', cursor: 'pointer', fontWeight: '500' }}>View calendar →</button>
                  </div>
                  {todayEvents.length === 0 ? (
                    <p style={{ color: '#8a8070', fontSize: '0.85rem', margin: 0 }}>No events today — clear schedule</p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                      {todayEvents.map((evt, i) => (
                        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.5rem 0', borderBottom: i < todayEvents.length - 1 ? '1px solid ' + (theme === 'dark' ? '#2a2825' : '#f0ece0') : 'none' }}>
                          <div style={{ width: '3px', height: '28px', borderRadius: '2px', background: '#c9a84c', flexShrink: 0 }}></div>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontSize: '0.85rem', fontWeight: '500', color: theme === 'dark' ? '#d4cfc8' : '#1a1814' }}>{evt.title}</div>
                            <div style={{ fontSize: '0.7rem', color: '#8a8070' }}>{evt.time || 'All day'}{evt.company ? ' · ' + evt.company : ''}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {tomorrowEvents.length > 0 && (
                    <div style={{ marginTop: '1rem', paddingTop: '0.75rem', borderTop: '1px solid ' + (theme === 'dark' ? '#2a2825' : '#f0ece0') }}>
                      <div style={{ fontSize: '0.7rem', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#8a8070', marginBottom: '0.5rem' }}>Tomorrow</div>
                      {tomorrowEvents.slice(0, 3).map((evt, i) => (
                        <div key={i} style={{ fontSize: '0.8rem', color: theme === 'dark' ? '#a8a49c' : '#6b6560', marginBottom: '0.3rem' }}>{evt.time || 'All day'} — {evt.title}</div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              {urgentProjects.length > 0 && (
                <div style={cardStyle}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                    <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: '600', color: theme === 'dark' ? '#e8e2d9' : '#0f0e0d' }}>High Priority Projects</h3>
                    <button onClick={() => setPage('projects')} style={{ background: 'none', border: 'none', color: '#c9a84c', fontSize: '0.75rem', cursor: 'pointer', fontWeight: '500' }}>View all →</button>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(auto-fill, minmax(280px, 1fr))', gap: '0.75rem' }}>
                    {urgentProjects.slice(0, 6).map((proj, i) => (
                      <div key={i} style={{ padding: '0.75rem 1rem', borderRadius: '10px', background: theme === 'dark' ? '#252220' : '#faf8f4', border: '1px solid ' + (theme === 'dark' ? '#333' : '#e8e2d9'), cursor: 'pointer' }} onClick={() => setPage('projects')}>
                        <div style={{ fontSize: '0.85rem', fontWeight: '500', color: theme === 'dark' ? '#d4cfc8' : '#1a1814', marginBottom: '0.25rem' }}>{proj.name}</div>
                        <div style={{ display: 'flex', gap: '0.5rem', fontSize: '0.7rem', color: '#8a8070' }}>
                          {proj.dueDate && !isNaN(new Date(proj.dueDate + 'T12:00:00').getTime()) && <span>Due {new Date(proj.dueDate + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>}
                          {proj.company && <span>· {proj.company.split(' ')[0]}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )
        })()}

        {!drilldown && page === 'financials' && !isDeveloper && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.25rem' }}>
              <h1 style={{ fontSize: isMobile ? '1.4rem' : '1.8rem', margin: 0, fontFamily: "'DM Serif Display', serif", fontWeight: '400' }}>Portfolio Overview</h1>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <button onClick={exportFinancialsPDF} style={{ padding: '0.35rem 0.75rem', border: '1px solid #ede8df', borderRadius: '8px', background: theme === 'dark' ? '#1e1e1e' : 'white', fontSize: '0.8rem', cursor: 'pointer', color: '#3a3530', fontWeight: '500', display: 'flex', alignItems: 'center', gap: '0.35rem' }}><svg width="15" height="15" viewBox="0 0 16 16" fill="none" style={{display:"block",flexShrink:0}}><rect x="2" y="1" width="9" height="12" rx="1.5" fill="#6b6560" opacity="0.7"/><rect x="4" y="1" width="9" height="12" rx="1.5" fill="#6b6560"/><rect x="9" y="1" width="4" height="4" rx="0" fill="#3a3530" opacity="0.4"/><rect x="6" y="7" width="5" height="1" rx="0.5" fill="#f4f0e8" opacity="0.9"/><rect x="6" y="9.5" width="3" height="1" rx="0.5" fill="#f4f0e8" opacity="0.6"/><circle cx="12" cy="12" r="3.5" fill="#c9a84c"/><path d="M12 10.5 L12 13.5 M10.5 12 L13.5 12" stroke="#0f0e0d" strokeWidth="1.2" strokeLinecap="round"/></svg></button>
                <select value={selectedYear} onChange={e => { setSelectedYear(e.target.value); setDrilldown(null) }} style={{ padding: '0.35rem 0.75rem', borderRadius: '4px', border: '1px solid #e0d8cc', background: theme === 'dark' ? '#1e1e1e' : 'white', fontSize: '0.85rem', cursor: 'pointer' }}>
                  <option value="2026">2026</option>
                  <option value="2025">2025</option>
                  <option value="2024">2024</option>
                  <option value="2023">2023</option>
                </select>
              </div>
            </div>
            <p style={{ color: '#8a8070', marginBottom: '1rem', fontSize: '0.85rem' }}>{selectedYear} · Live from QuickBooks</p>

            <div style={{ display: 'flex', gap: '0', marginBottom: '1.5rem', borderBottom: theme === 'dark' ? '1px solid #333' : '1px solid #e8e2d9' }}>
              {[['overview', 'Overview'], ['banking', 'Banking']].map(([id, label]) => (
                <button key={id} onClick={() => setFinancialsTab(id)} style={{ padding: '0.6rem 1.25rem', border: 'none', background: 'none', cursor: 'pointer', fontSize: '0.85rem', fontWeight: financialsTab === id ? '600' : '400', color: financialsTab === id ? (theme === 'dark' ? '#e8e2d9' : '#0f0e0d') : '#8a8070', borderBottom: financialsTab === id ? '2px solid #c9a84c' : '2px solid transparent', marginBottom: '-1px' }}>
                  {label}
                </button>
              ))}
            </div>

            {financialsTab === 'overview' && <>
            <h2 style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: '#8a8070', marginBottom: '1rem' }}>Consolidated</h2>
            <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, 1fr)', gap: '0.75rem', marginBottom: '1.5rem' }}>
              {[
                { label: 'Total Revenue', value: totalIncome, color: '#4a6741' },
                { label: 'Total Expenses', value: totalExpenses, color: '#b85c38' },
                { label: 'Net Income', value: totalNet, color: totalNet >= 0 ? '#3d5a6e' : '#b85c38' },
              ].map(({ label, value, color }) => (
                <div key={label} style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', border: 'none', borderRadius: '12px', boxShadow: '0 2px 12px rgba(0,0,0,0.06)', padding: '1rem', borderTop: '3px solid ' + color }}>
                  <div style={{ fontSize: '0.7rem', color: '#8a8070', marginBottom: '0.4rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{label}</div>
                  <div style={{ fontSize: isMobile ? '1.4rem' : '2rem', fontWeight: '600', color: value < 0 ? '#b85c38' : '#0f0e0d', fontFamily: "'DM Serif Display', serif", letterSpacing: '-0.01em' }}>{loadingFinancials ? '-' : fmt(value)}</div>
                </div>
              ))}
            </div>
            {!loadingFinancials && (
              <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)', gap: '0.75rem', marginBottom: '1.5rem' }}>
                {[
                  { label: 'EBITDA', value: totalEBITDA, isCurrency: true, color: '#c9a84c' },
                  { label: 'Gross Margin', value: grossMarginPct, isCurrency: false, color: '#4a6741' },
                  { label: 'Net Margin', value: netMarginPct, isCurrency: false, color: '#3d5a6e' },
                  { label: 'Operating Margin', value: operatingMarginPct, isCurrency: false, color: '#8a6d3b' },
                ].map((kpi) => (
                  <div key={kpi.label} style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', border: 'none', borderRadius: '12px', boxShadow: '0 2px 12px rgba(0,0,0,0.06)', padding: '1rem', borderTop: '3px solid ' + kpi.color }}>
                    <div style={{ fontSize: '0.7rem', color: '#8a8070', marginBottom: '0.4rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{kpi.label}</div>
                    <div style={{ fontSize: isMobile ? '1.2rem' : '1.6rem', fontWeight: '600', color: parseFloat(kpi.value) < 0 ? '#b85c38' : '#0f0e0d', fontFamily: "'DM Serif Display', serif", letterSpacing: '-0.01em' }}>{kpi.isCurrency ? fmt(kpi.value) : kpi.value + '%'}</div>
                  </div>
                ))}
              </div>
            )}

            {!loadingFinancials && chartData.length > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: '0.75rem', marginBottom: '1.5rem' }}>
                <div style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', border: 'none', borderRadius: '12px', boxShadow: '0 2px 12px rgba(0,0,0,0.06)', padding: '1.25rem' }}>
                  <div style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: '#8a8070', marginBottom: '1rem' }}>Revenue vs Expenses</div>
                  <ResponsiveContainer width="100%" height={180}>
                    <BarChart data={chartData} barGap={4}>
                      <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#8a8070' }} axisLine={false} tickLine={false} />
                      <YAxis tickFormatter={fmtK} tick={{ fontSize: 10, fill: '#8a8070' }} axisLine={false} tickLine={false} />
                      <Tooltip content={<CustomTooltip />} />
                      <Bar dataKey="Revenue" fill="#4a6741" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="Expenses" fill="#b85c38" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                  <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', marginTop: '0.5rem' }}>
                    <div style={{ fontSize: '0.7rem', color: '#4a6741', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                      <div style={{ width: 10, height: 10, background: '#4a6741', borderRadius: 2 }} /> Revenue
                    </div>
                    <div style={{ fontSize: '0.7rem', color: '#b85c38', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                      <div style={{ width: 10, height: 10, background: '#b85c38', borderRadius: 2 }} /> Expenses
                    </div>
                  </div>
                </div>
                <div style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', border: 'none', borderRadius: '12px', boxShadow: '0 2px 12px rgba(0,0,0,0.06)', padding: '1.25rem' }}>
                  <div style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: '#8a8070', marginBottom: '1rem' }}>Net Income by Subsidiary</div>
                  <ResponsiveContainer width="100%" height={180}>
                    <BarChart data={chartData}>
                      <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#8a8070' }} axisLine={false} tickLine={false} />
                      <YAxis tickFormatter={fmtK} tick={{ fontSize: 10, fill: '#8a8070' }} axisLine={false} tickLine={false} />
                      <Tooltip content={<CustomTooltip />} />
                      <Bar dataKey="Net Income" radius={[3, 3, 0, 0]}>
                        {chartData.map((entry, index) => (
                          <Cell key={index} fill={entry['Net Income'] >= 0 ? '#3d5a6e' : '#b85c38'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {agingData && (
              <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: '0.75rem', marginBottom: '1.5rem' }}>
                <div style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', borderRadius: '12px', boxShadow: theme === 'dark' ? '0 2px 12px rgba(0,0,0,0.3)' : '0 2px 12px rgba(0,0,0,0.06)', padding: '1.25rem' }}>
                  <div style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: '#8a8070', marginBottom: '1rem' }}>Accounts Receivable Aging</div>
                  {agingData.map(comp => {
                    const rows = comp.ar && comp.ar.rows ? comp.ar.rows.filter(r => !r.colHeaders && !r.isHeader) : []
                    const total = rows.find(r => r.isTotal)
                    if (!total || total.value === 0) return null
                    const currentPct = total.value > 0 ? ((total.current || 0) / total.value * 100) : 0
                    const over30Pct = total.value > 0 ? ((total.over30 || 0) / total.value * 100) : 0
                    const over60Pct = total.value > 0 ? ((total.over60 || 0) / total.value * 100) : 0
                    const over90Pct = total.value > 0 ? ((total.over90 || 0) / total.value * 100) : 0
                    const over91Pct = total.value > 0 ? ((total.over91 || 0) / total.value * 100) : 0
                    return (
                      <div key={comp.key} style={{ marginBottom: '1rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                          <span style={{ fontWeight: '600', fontSize: '0.85rem' }}>{comp.name}</span>
                          <span style={{ fontWeight: '600', fontSize: '0.85rem', color: theme === 'dark' ? '#e8e2d9' : '#0f0e0d' }}>{'$' + total.value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        </div>
                        <div style={{ display: 'flex', height: '12px', borderRadius: '6px', overflow: 'hidden', marginBottom: '0.4rem' }}>
                          {currentPct > 0 && <div style={{ width: currentPct + '%', background: '#4a6741' }} title={'Current: $' + (total.current || 0).toLocaleString()} />}
                          {over30Pct > 0 && <div style={{ width: over30Pct + '%', background: '#c9a84c' }} title={'1-30: $' + (total.over30 || 0).toLocaleString()} />}
                          {over60Pct > 0 && <div style={{ width: over60Pct + '%', background: '#b85c38' }} title={'31-60: $' + (total.over60 || 0).toLocaleString()} />}
                          {over90Pct > 0 && <div style={{ width: over90Pct + '%', background: '#9a4a2a' }} title={'61-90: $' + (total.over90 || 0).toLocaleString()} />}
                          {over91Pct > 0 && <div style={{ width: over91Pct + '%', background: '#8b0000' }} title={'91+: $' + (total.over91 || 0).toLocaleString()} />}
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(2, 1fr)' : 'repeat(3, 1fr)', gap: isMobile ? '0.2rem' : '0.4rem', fontSize: isMobile ? '0.6rem' : '0.65rem', color: '#8a8070' }}>
                          {total.current > 0 && <span style={{ whiteSpace: 'nowrap' }}><span style={{ display: 'inline-block', width: 7, height: 7, background: '#4a6741', borderRadius: 2, marginRight: 2 }} />Current {'$' + total.current.toLocaleString()}</span>}
                          {total.over30 > 0 && <span style={{ whiteSpace: 'nowrap' }}><span style={{ display: 'inline-block', width: 7, height: 7, background: '#c9a84c', borderRadius: 2, marginRight: 2 }} />1-30 {'$' + total.over30.toLocaleString()}</span>}
                          {total.over60 > 0 && <span style={{ whiteSpace: 'nowrap' }}><span style={{ display: 'inline-block', width: 7, height: 7, background: '#b85c38', borderRadius: 2, marginRight: 2 }} />31-60 {'$' + total.over60.toLocaleString()}</span>}
                          {total.over90 > 0 && <span style={{ whiteSpace: 'nowrap' }}><span style={{ display: 'inline-block', width: 7, height: 7, background: '#9a4a2a', borderRadius: 2, marginRight: 2 }} />61-90 {'$' + total.over90.toLocaleString()}</span>}
                          {total.over91 > 0 && <span style={{ whiteSpace: 'nowrap' }}><span style={{ display: 'inline-block', width: 7, height: 7, background: '#8b0000', borderRadius: 2, marginRight: 2 }} />91+ {'$' + total.over91.toLocaleString()}</span>}
                        </div>

                      </div>
                    )
                  })}
                </div>
                <div style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', borderRadius: '12px', boxShadow: theme === 'dark' ? '0 2px 12px rgba(0,0,0,0.3)' : '0 2px 12px rgba(0,0,0,0.06)', padding: '1.25rem' }}>
                  <div style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: '#8a8070', marginBottom: '1rem' }}>Accounts Payable Aging</div>
                  {agingData.map(comp => {
                    const rows = comp.ap && comp.ap.rows ? comp.ap.rows.filter(r => !r.colHeaders && !r.isHeader) : []
                    const total = rows.find(r => r.isTotal)
                    if (!total || total.value === 0) return null
                    const currentPct = total.value > 0 ? ((total.current || 0) / total.value * 100) : 0
                    const over30Pct = total.value > 0 ? ((total.over30 || 0) / total.value * 100) : 0
                    const over60Pct = total.value > 0 ? ((total.over60 || 0) / total.value * 100) : 0
                    const over90Pct = total.value > 0 ? ((total.over90 || 0) / total.value * 100) : 0
                    const over91Pct = total.value > 0 ? ((total.over91 || 0) / total.value * 100) : 0
                    return (
                      <div key={comp.key} style={{ marginBottom: '1rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                          <span style={{ fontWeight: '600', fontSize: '0.85rem' }}>{comp.name}</span>
                          <span style={{ fontWeight: '600', fontSize: '0.85rem', color: theme === 'dark' ? '#e8e2d9' : '#0f0e0d' }}>{'$' + total.value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        </div>
                        <div style={{ display: 'flex', height: '12px', borderRadius: '6px', overflow: 'hidden', marginBottom: '0.4rem' }}>
                          {currentPct > 0 && <div style={{ width: currentPct + '%', background: '#4a6741' }} title={'Current: $' + (total.current || 0).toLocaleString()} />}
                          {over30Pct > 0 && <div style={{ width: over30Pct + '%', background: '#c9a84c' }} title={'1-30: $' + (total.over30 || 0).toLocaleString()} />}
                          {over60Pct > 0 && <div style={{ width: over60Pct + '%', background: '#b85c38' }} title={'31-60: $' + (total.over60 || 0).toLocaleString()} />}
                          {over90Pct > 0 && <div style={{ width: over90Pct + '%', background: '#9a4a2a' }} title={'61-90: $' + (total.over90 || 0).toLocaleString()} />}
                          {over91Pct > 0 && <div style={{ width: over91Pct + '%', background: '#8b0000' }} title={'91+: $' + (total.over91 || 0).toLocaleString()} />}
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(2, 1fr)' : 'repeat(3, 1fr)', gap: isMobile ? '0.2rem' : '0.4rem', fontSize: isMobile ? '0.6rem' : '0.65rem', color: '#8a8070' }}>
                          {total.current > 0 && <span style={{ whiteSpace: 'nowrap' }}><span style={{ display: 'inline-block', width: 7, height: 7, background: '#4a6741', borderRadius: 2, marginRight: 2 }} />Current {'$' + total.current.toLocaleString()}</span>}
                          {total.over30 > 0 && <span style={{ whiteSpace: 'nowrap' }}><span style={{ display: 'inline-block', width: 7, height: 7, background: '#c9a84c', borderRadius: 2, marginRight: 2 }} />1-30 {'$' + total.over30.toLocaleString()}</span>}
                          {total.over60 > 0 && <span style={{ whiteSpace: 'nowrap' }}><span style={{ display: 'inline-block', width: 7, height: 7, background: '#b85c38', borderRadius: 2, marginRight: 2 }} />31-60 {'$' + total.over60.toLocaleString()}</span>}
                          {total.over90 > 0 && <span style={{ whiteSpace: 'nowrap' }}><span style={{ display: 'inline-block', width: 7, height: 7, background: '#9a4a2a', borderRadius: 2, marginRight: 2 }} />61-90 {'$' + total.over90.toLocaleString()}</span>}
                          {total.over91 > 0 && <span style={{ whiteSpace: 'nowrap' }}><span style={{ display: 'inline-block', width: 7, height: 7, background: '#8b0000', borderRadius: 2, marginRight: 2 }} />91+ {'$' + total.over91.toLocaleString()}</span>}
                        </div>

                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            <h2 style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: '#8a8070', marginBottom: '1rem' }}>Subsidiaries</h2>
            {loadingFinancials ? <p style={{ color: '#8a8070' }}>Loading...</p> : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {data.map((sub) => {
                  const income = getMetric(sub.report, 'Total Income')
                  const expenses = getTotalExpenses(sub.report)
                  const gross = getMetric(sub.report, 'Gross Profit')
                  const net = getMetric(sub.report, 'Net Income')
                  const margin = income > 0 ? ((net / income) * 100).toFixed(1) : '0.0'
                  const marginPct = Math.min(Math.max(parseFloat(margin), 0), 30) / 30 * 100
                  return (
                    <div key={sub.name} onClick={() => companyKeys[sub.name] && openDrilldown(companyKeys[sub.name])} style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', border: 'none', borderRadius: '12px', boxShadow: '0 2px 12px rgba(0,0,0,0.06)', padding: '1.25rem', cursor: companyKeys[sub.name] ? 'pointer' : 'default' }} onMouseEnter={e => companyKeys[sub.name] && (e.currentTarget.style.boxShadow = '0 2px 12px rgba(0,0,0,0.08)')} onMouseLeave={e => e.currentTarget.style.boxShadow = 'none'}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                        <h3 style={{ margin: 0, fontSize: '0.95rem' }}>{sub.name}</h3>
                        <span style={{ fontSize: '0.7rem', padding: '0.2rem 0.6rem', borderRadius: '20px', background: net >= 0 ? '#e8f0e8' : '#fdf3e0', color: net >= 0 ? '#4a6741' : '#9a6a20' }}>
                          {net >= 0 ? 'Profitable' : 'Loss'}
                        </span>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : 'repeat(4, 1fr)', gap: '0.75rem' }}>
                        {[{ label: 'Revenue', value: income }, { label: 'Gross Profit', value: gross }, { label: 'Expenses', value: expenses }, { label: 'Net Income', value: net }].map(({ label, value }) => (
                          <div key={label}>
                            <div style={{ fontSize: '0.6rem', color: '#8a8070', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.2rem' }}>{label}</div>
                            <div style={{ fontSize: isMobile ? '0.95rem' : '1.1rem', fontWeight: '600', color: value < 0 ? '#b85c38' : '#0f0e0d' }}>{fmt(value)}</div>
                          </div>
                        ))}
                      </div>
                      <div style={{ marginTop: '1rem', paddingTop: '0.75rem', borderTop: '1px solid #f0ece0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#8a8070', marginBottom: '0.3rem' }}>
                          <span>Net margin</span>
                          <strong style={{ color: parseFloat(margin) < 0 ? '#b85c38' : '#4a6741' }}>{margin}%</strong>
                        </div>
                        <div style={{ background: theme === 'dark' ? '#2a2825' : '#f0ece0', borderRadius: '4px', height: '8px', position: 'relative', overflow: 'visible' }}>
                          <div style={{ width: marginPct + '%', height: '100%', background: parseFloat(margin) < 0 ? '#b85c38' : parseFloat(margin) >= 15 ? '#4a6741' : '#c9a84c', borderRadius: '4px' }} />
                          <div style={{ position: 'absolute', top: '-4px', left: '50%', width: '3px', height: '16px', background: '#333', borderRadius: '2px', zIndex: 2 }} />
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.6rem', color: '#8a8070', marginTop: '0.3rem' }}>
                          <span style={{ color: parseFloat(margin) >= 15 ? '#4a6741' : '#c9a84c' }}>{parseFloat(margin) >= 15 ? 'Goal reached' : 'Below goal'}</span>
                          <span>Goal: 15%</span>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.75rem', flexWrap: 'wrap' }}>
                        {[['pl', 'P&L'], ['balance', 'Balance Sheet'], ['cashflow', 'Cash Flow'], ['ar', 'A/R Aging'], ['ap', 'A/P Aging']].map(([type, label]) => (
                          <button key={type} onClick={e => { e.stopPropagation(); openReport(companyKeys[sub.name], type) }} style={{ padding: '0.25rem 0.6rem', borderRadius: '4px', border: '1px solid #e0d8cc', background: theme === 'dark' ? '#1e1e1e' : 'white', fontSize: '0.7rem', cursor: 'pointer', color: '#3a3530' }}>
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
            </>}

            {financialsTab === 'banking' && (
              <div>
                {loadingBanking ? (
                  <div style={{ textAlign: 'center', padding: '3rem', color: '#8a8070' }}>Loading bank accounts...</div>
                ) : (
                  <>
                    {/* Consolidated banking summary */}
                    {(() => {
                      const allAccounts = bankingData.flatMap(c => (c.accounts || []).map(a => ({ ...a, companyKey: c.companyKey, companyName: c.company })))
                      const visibleAccounts = allAccounts.filter(a => !hiddenBankAccounts.includes(a.companyKey + '-' + a.id))
                      const totalCash = visibleAccounts.filter(a => a.type === 'Bank').reduce((s, a) => s + a.balance, 0)
                      const totalCC = visibleAccounts.filter(a => a.type === 'Credit Card').reduce((s, a) => s + a.balance, 0)
                      const hiddenCount = allAccounts.length - visibleAccounts.length
                      return (
                        <>
                          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '0.75rem' }}>
                            <button onClick={() => setShowManageAccounts(true)} style={{ padding: '0.35rem 0.75rem', borderRadius: '8px', border: theme === 'dark' ? '1px solid #444' : '1px solid #e0d8cc', background: theme === 'dark' ? '#1e1e1e' : 'white', fontSize: '0.78rem', cursor: 'pointer', color: '#8a8070', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                              <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M7 1.5v11M1.5 7h11" stroke="#8a8070" strokeWidth="1.5" strokeLinecap="round"/></svg>
                              Manage Accounts{hiddenCount > 0 ? ' (' + hiddenCount + ' hidden)' : ''}
                            </button>
                          </div>
                          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, 1fr)', gap: '0.75rem', marginBottom: '1.5rem' }}>
                            <div style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', borderRadius: '12px', boxShadow: '0 2px 12px rgba(0,0,0,0.06)', padding: '1rem', borderTop: '3px solid #4a6741' }}>
                              <div style={{ fontSize: '0.7rem', color: '#8a8070', marginBottom: '0.4rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Total Cash</div>
                              <div style={{ fontSize: isMobile ? '1.4rem' : '2rem', fontWeight: '600', color: '#0f0e0d', fontFamily: "'DM Serif Display', serif" }}>{fmt(totalCash)}</div>
                            </div>
                            <div style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', borderRadius: '12px', boxShadow: '0 2px 12px rgba(0,0,0,0.06)', padding: '1rem', borderTop: '3px solid #b85c38' }}>
                              <div style={{ fontSize: '0.7rem', color: '#8a8070', marginBottom: '0.4rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Credit Card Balances</div>
                              <div style={{ fontSize: isMobile ? '1.4rem' : '2rem', fontWeight: '600', color: totalCC < 0 ? '#b85c38' : '#0f0e0d', fontFamily: "'DM Serif Display', serif" }}>{fmt(Math.abs(totalCC))}</div>
                            </div>
                            <div style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', borderRadius: '12px', boxShadow: '0 2px 12px rgba(0,0,0,0.06)', padding: '1rem', borderTop: '3px solid #3d5a6e' }}>
                              <div style={{ fontSize: '0.7rem', color: '#8a8070', marginBottom: '0.4rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Net Cash Position</div>
                              <div style={{ fontSize: isMobile ? '1.4rem' : '2rem', fontWeight: '600', color: (totalCash + totalCC) < 0 ? '#b85c38' : '#0f0e0d', fontFamily: "'DM Serif Display', serif" }}>{fmt(totalCash + totalCC)}</div>
                            </div>
                          </div>
                        </>
                      )
                    })()}

                    {/* Per-company visible accounts */}
                    {bankingData.map(comp => {
                      const visibleAccounts = (comp.accounts || []).filter(a => !hiddenBankAccounts.includes(comp.companyKey + '-' + a.id))
                      if (visibleAccounts.length === 0) return null
                      const companyBank = visibleAccounts.filter(a => a.type === 'Bank').reduce((s, a) => s + a.balance, 0)
                      const companyCC = visibleAccounts.filter(a => a.type === 'Credit Card').reduce((s, a) => s + a.balance, 0)
                      return (
                        <div key={comp.companyKey} style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', borderRadius: '12px', boxShadow: '0 2px 12px rgba(0,0,0,0.06)', padding: '1.25rem', marginBottom: '1rem' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                            <h3 style={{ margin: 0, fontSize: '1rem', fontFamily: "'DM Serif Display', serif", fontWeight: '400' }}>{comp.company}</h3>
                            <div style={{ fontSize: '0.75rem', color: '#8a8070' }}>{visibleAccounts.length} account{visibleAccounts.length !== 1 ? 's' : ''}</div>
                          </div>

                          {visibleAccounts.map(account => (
                            <div key={account.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.65rem 0', borderBottom: theme === 'dark' ? '1px solid #2a2825' : '1px solid #f0ece4' }}>
                              <div>
                                <div style={{ fontSize: '0.85rem', fontWeight: '500', color: theme === 'dark' ? '#e8e2d9' : '#1a1814' }}>{account.name}</div>
                                <div style={{ fontSize: '0.7rem', color: '#8a8070' }}>{account.type}{account.subType ? ' · ' + account.subType : ''}</div>
                              </div>
                              <div style={{ fontSize: '1.05rem', fontWeight: '600', color: account.balance < 0 ? '#b85c38' : (theme === 'dark' ? '#e8e2d9' : '#0f0e0d'), fontFamily: "'DM Serif Display', serif" }}>
                                {account.balance < 0 ? '-' : ''}{fmt(Math.abs(account.balance))}
                              </div>
                            </div>
                          ))}

                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem 0 0', marginTop: '0.25rem' }}>
                            <div style={{ fontSize: '0.75rem', fontWeight: '600', color: '#8a8070', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Net Cash</div>
                            <div style={{ fontSize: '1.1rem', fontWeight: '700', color: (companyBank + companyCC) < 0 ? '#b85c38' : '#4a6741', fontFamily: "'DM Serif Display', serif" }}>{fmt(companyBank + companyCC)}</div>
                          </div>
                        </div>
                      )
                    })}

                    {bankingData.every(c => !(c.accounts || []).some(a => !hiddenBankAccounts.includes(c.companyKey + '-' + a.id))) && (
                      <div style={{ textAlign: 'center', padding: '3rem', color: '#8a8070', fontSize: '0.85rem' }}>No visible accounts. Click "Manage Accounts" to show accounts.</div>
                    )}
                  </>
                )}

                {/* Manage Accounts Modal */}
                {showManageAccounts && (
                  <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
                    <div style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', borderRadius: '14px', width: '480px', maxWidth: '100%', maxHeight: '80vh', display: 'flex', flexDirection: 'column' }}>
                      <div style={{ padding: '1.25rem 1.5rem', borderBottom: theme === 'dark' ? '1px solid #333' : '1px solid #e8e2d9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <div style={{ fontWeight: '600', fontSize: '1rem' }}>Manage Accounts</div>
                          <div style={{ fontSize: '0.75rem', color: '#8a8070', marginTop: '0.15rem' }}>Toggle which accounts appear on your dashboard</div>
                        </div>
                        <button onClick={() => setShowManageAccounts(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#8a8070', fontSize: '1.2rem' }}>✕</button>
                      </div>
                      <div style={{ flex: 1, overflowY: 'auto', padding: '0.5rem 0' }}>
                        {bankingData.map(comp => {
                          if (!comp.accounts || comp.accounts.length === 0) return null
                          return (
                            <div key={comp.companyKey}>
                              <div style={{ padding: '0.75rem 1.5rem 0.4rem', fontSize: '0.7rem', color: '#8a8070', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: '600' }}>{comp.company}</div>
                              {comp.accounts.map(account => {
                                const accountKey = comp.companyKey + '-' + account.id
                                const isVisible = !hiddenBankAccounts.includes(accountKey)
                                return (
                                  <div key={account.id} onClick={() => {
                                    const updated = isVisible ? [...hiddenBankAccounts, accountKey] : hiddenBankAccounts.filter(k => k !== accountKey)
                                    setHiddenBankAccounts(updated)
                                    try { localStorage.setItem('hiddenBankAccounts', JSON.stringify(updated)) } catch {}
                                  }} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.6rem 1.5rem', cursor: 'pointer', background: 'transparent', transition: 'background 0.1s' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                      <div style={{ width: '20px', height: '20px', borderRadius: '4px', border: theme === 'dark' ? '2px solid #555' : '2px solid #d0c8bc', background: isVisible ? '#c9a84c' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, transition: 'all 0.15s' }}>
                                        {isVisible && <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M2.5 6 L5 8.5 L9.5 3.5" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>}
                                      </div>
                                      <div>
                                        <div style={{ fontSize: '0.85rem', fontWeight: '500', color: theme === 'dark' ? '#e8e2d9' : '#1a1814' }}>{account.name}</div>
                                        <div style={{ fontSize: '0.68rem', color: '#8a8070' }}>{account.type}{account.subType ? ' · ' + account.subType : ''}</div>
                                      </div>
                                    </div>
                                    <div style={{ fontSize: '0.9rem', fontWeight: '500', color: account.balance < 0 ? '#b85c38' : '#8a8070' }}>
                                      {fmt(Math.abs(account.balance))}
                                    </div>
                                  </div>
                                )
                              })}
                            </div>
                          )
                        })}
                      </div>
                      <div style={{ padding: '1rem 1.5rem', borderTop: theme === 'dark' ? '1px solid #333' : '1px solid #e8e2d9', display: 'flex', justifyContent: 'flex-end' }}>
                        <button onClick={() => setShowManageAccounts(false)} style={{ padding: '0.5rem 1.25rem', borderRadius: '8px', border: 'none', background: '#0f0e0d', color: 'white', cursor: 'pointer', fontSize: '0.85rem', fontWeight: '500' }}>Done</button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {!drilldown && page === 'projects' && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.25rem' }}>
              <h1 style={{ fontSize: isMobile ? '1.4rem' : '1.8rem', margin: 0, color: theme === 'dark' ? '#e8e2d9' : '#1a1814' }}>Projects</h1>
              {!isGuest && <button onClick={() => setShowModal(true)} style={{ padding: isMobile ? '0.4rem 0.75rem' : '0.5rem 1.25rem', borderRadius: '8px', border: 'none', background: '#0f0e0d', color: 'white', cursor: 'pointer', transition: 'transform 0.15s, opacity 0.15s', fontSize: isMobile ? '0.75rem' : '0.85rem', fontWeight: '500' }}>
                + Project
              </button>}
            </div>
            <p style={{ color: '#8a8070', marginBottom: '1.25rem', fontSize: '0.8rem' }}>
              {activeTasks.length} active · {tasks.length} total
            </p>

            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <select value={filterCompany} onChange={e => setFilterCompany(e.target.value)} style={{ padding: '0.35rem 0.6rem', borderRadius: '4px', border: '1px solid #ede8df', borderRadius: '8px', background: theme === 'dark' ? '#1e1e1e' : 'white', fontSize: '0.8rem', cursor: 'pointer' }}>
                {companies.map(c => <option key={c} value={c}>{isMobile ? (c === 'all' ? 'All' : companyLabels[c].split(' ')[0]) : companyLabels[c]}</option>)}
              </select>
              <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} style={{ padding: '0.35rem 0.6rem', borderRadius: '4px', border: '1px solid #ede8df', borderRadius: '8px', background: theme === 'dark' ? '#1e1e1e' : 'white', fontSize: '0.8rem', cursor: 'pointer' }}>
                {statuses.map(s => <option key={s} value={s}>{s === 'all' ? 'All Statuses' : s}</option>)}
              </select>
              <select value={filterLead} onChange={e => setFilterLead(e.target.value)} style={{ padding: '0.35rem 0.6rem', borderRadius: '4px', border: '1px solid #ede8df', borderRadius: '8px', background: theme === 'dark' ? '#1e1e1e' : 'white', fontSize: '0.8rem', cursor: 'pointer' }}>
                <option value="all">All Leads</option>
                {[...new Set(tasks.map(t => t.lead).filter(Boolean))].sort().map(l => <option key={l} value={l}>{l}</option>)}
              </select>
              <span style={{ fontSize: '0.8rem', color: '#8a8070', alignSelf: 'center' }}>{filteredTasks.length} tasks</span>
              <div style={{ marginLeft: 'auto', display: 'flex', gap: '0.25rem', background: theme === 'dark' ? '#2a2825' : '#f0ece0', borderRadius: '8px', padding: '0.2rem' }}>
                <button onClick={() => setProjectsView('list')} style={{ padding: '0.3rem 0.65rem', borderRadius: '6px', border: 'none', background: projectsView === 'list' ? (theme === 'dark' ? '#333' : 'white') : 'transparent', cursor: 'pointer', fontSize: '0.75rem', fontWeight: '500', color: projectsView === 'list' ? (theme === 'dark' ? '#e8e2d9' : '#0f0e0d') : '#8a8070', boxShadow: projectsView === 'list' ? '0 1px 4px rgba(0,0,0,0.08)' : 'none', transition: 'all 0.15s' }}>List</button>
                <button onClick={() => setProjectsView('timeline')} style={{ padding: '0.3rem 0.65rem', borderRadius: '6px', border: 'none', background: projectsView === 'timeline' ? (theme === 'dark' ? '#333' : 'white') : 'transparent', cursor: 'pointer', fontSize: '0.75rem', fontWeight: '500', color: projectsView === 'timeline' ? (theme === 'dark' ? '#e8e2d9' : '#0f0e0d') : '#8a8070', boxShadow: projectsView === 'timeline' ? '0 1px 4px rgba(0,0,0,0.08)' : 'none', transition: 'all 0.15s' }}>Timeline</button>
              </div>
            </div>

            {projectsView === 'timeline' && (() => {
              const subsidiaryColors = {
                'Nectera Holdings': '#c9a84c',
                'Xtract Environmental Services': '#3d5a6e',
                'Bug Control Specialist': '#4a6741',
                'Lush Green Landscapes': '#7a5c3e',
              }
              const timelineTasks = filteredTasks.filter(t => t.dueDate)
              if (timelineTasks.length === 0) return <div style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', borderRadius: '12px', boxShadow: theme === 'dark' ? '0 2px 12px rgba(0,0,0,0.3)' : '0 2px 12px rgba(0,0,0,0.06)', padding: '3rem', textAlign: 'center', color: '#8a8070', fontSize: '0.85rem' }}>No projects with due dates found.<br/>Add due dates to projects in Google Sheets.</div>

              // Calculate date range
              const today = new Date()
              const dates = timelineTasks.map(t => new Date(t.dueDate + 'T12:00:00'))
              const minDate = new Date(Math.min(...dates, today))
              const maxDate = new Date(Math.max(...dates))
              minDate.setDate(minDate.getDate() - 7)
              maxDate.setDate(maxDate.getDate() + 7)
              const totalDays = Math.ceil((maxDate - minDate) / (1000 * 60 * 60 * 24))

              // Generate month labels
              const months = []
              const cur = new Date(minDate)
              while (cur <= maxDate) {
                months.push({ label: cur.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }), date: new Date(cur) })
                cur.setMonth(cur.getMonth() + 1)
                cur.setDate(1)
              }

              const todayPct = ((today - minDate) / (maxDate - minDate)) * 100

              return (
                <div style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', borderRadius: '12px', boxShadow: theme === 'dark' ? '0 2px 12px rgba(0,0,0,0.3)' : '0 2px 12px rgba(0,0,0,0.06)', padding: '1.25rem', overflowX: 'auto' }}>
                  <div style={{ minWidth: '600px' }}>
                    {/* Month headers */}
                    <div style={{ display: 'flex', marginBottom: '0.5rem', position: 'relative', height: '20px' }}>
                      {months.map((m, i) => {
                        const pct = ((m.date - minDate) / (maxDate - minDate)) * 100
                        return <div key={i} style={{ position: 'absolute', left: pct + '%', fontSize: '0.65rem', color: '#a09880', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{m.label}</div>
                      })}
                    </div>
                    {/* Today line + rows */}
                    <div style={{ position: 'relative' }}>
                      {/* Today marker */}
                      <div style={{ position: 'absolute', left: todayPct + '%', top: 0, bottom: 0, width: '2px', background: '#c9a84c', opacity: 0.6, zIndex: 2 }} />
                      <div style={{ position: 'absolute', left: 'calc(' + todayPct + '% - 14px)', top: '-18px', fontSize: '0.6rem', color: '#c9a84c', fontWeight: '700' }}>TODAY</div>
                      {/* Task rows */}
                      {timelineTasks.map((task, i) => {
                        const company = Object.keys(subsidiaryColors).find(k => task.company && task.company.includes(k.split(' ')[0])) || 'Nectera Holdings'
                        const color = subsidiaryColors[company] || '#6b6560'
                        const dueDate = new Date(task.dueDate + 'T12:00:00')
                        const startDate = task.startDate ? new Date(task.startDate + 'T12:00:00') : new Date(dueDate.getTime() - 7 * 24 * 60 * 60 * 1000)
                        const startPct = Math.max(0, ((startDate - minDate) / (maxDate - minDate)) * 100)
                        const endPct = Math.min(100, ((dueDate - minDate) / (maxDate - minDate)) * 100)
                        const widthPct = Math.max(1, endPct - startPct)
                        const isOverdue = dueDate < today && task.status !== 'Complete'
                        return (
                          <div key={i} style={{ display: 'flex', alignItems: 'center', marginBottom: '0.5rem', gap: '0.75rem' }}>
                            <div style={{ width: isMobile ? '80px' : '160px', flexShrink: 0, fontSize: '0.72rem', color: theme === 'dark' ? '#d4cfc6' : '#3a3530', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'right' }} title={task.name}>{task.name}</div>
                            <div style={{ flex: 1, position: 'relative', height: '28px' }}>
                              <div style={{ position: 'absolute', left: startPct + '%', width: widthPct + '%', height: '100%', borderRadius: '4px', background: color, opacity: task.status === 'Complete' ? 0.4 : isOverdue ? 0.9 : 0.75, display: 'flex', alignItems: 'center', padding: '0 0.5rem', boxSizing: 'border-box', cursor: 'default', border: isOverdue ? '1.5px solid #b85c38' : 'none' }}>
                                <span style={{ fontSize: '0.65rem', color: 'white', fontWeight: '600', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{task.status === 'Complete' ? '✓' : task.dueDate}</span>
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                    {/* Legend */}
                    <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem', flexWrap: 'wrap', paddingTop: '0.75rem', borderTop: '1px solid #f0ece0' }}>
                      {Object.entries(subsidiaryColors).map(([name, color]) => (
                        <div key={name} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.72rem', color: theme === 'dark' ? '#a09880' : '#6b6560' }}>
                          <div style={{ width: '10px', height: '10px', borderRadius: '2px', background: color }} />
                          {name.split(' ')[0]}
                        </div>
                      ))}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.72rem', color: theme === 'dark' ? '#a09880' : '#6b6560' }}>
                        <div style={{ width: '10px', height: '2px', background: '#c9a84c' }} />Today
                      </div>
                    </div>
                  </div>
                </div>
              )
            })()}

            {loadingTasks ? <p style={{ color: '#8a8070' }}>Loading tasks...</p> : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                {filteredTasks.map((task, i) => {
                  const sc = statusColor(task.status)
                  const pc = priorityColor(task.priority)
                  const isExpanded = expandedTask === i
                  return (
                    <div key={i} style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', border: 'none', borderRadius: '12px', boxShadow: '0 2px 12px rgba(0,0,0,0.06)', padding: isMobile ? '0.75rem 1rem' : '1rem 1.25rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div onClick={() => { setExpandedTask(isExpanded ? null : i); if (!isExpanded) { const pid = task.rowIndex || (task.companyKey + '-' + task.name.replace(/\s+/g, '-')); loadSubtasks(pid) } }} style={{ fontWeight: '500', marginBottom: '0.25rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: isMobile ? '0.85rem' : '0.95rem' }}>
                            <span style={{ fontSize: '0.65rem', color: '#8a8070', flexShrink: 0 }}>{isExpanded ? 'v' : '>'}</span>
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: isMobile ? 'nowrap' : 'normal' }}>{task.name}</span>
                          </div>
                          {task.dueDate && <div style={{ fontSize: '0.7rem', color: '#8a8070' }}>Due: {task.dueDate}</div>}
                          {(() => { const pid = task.rowIndex || (task.companyKey + '-' + task.name.replace(/\s+/g, '-')); const items = subtasks[pid] || []; if (items.length === 0) return null; const done = items.filter(s => s.done).length; const pct = Math.round(done / items.length * 100); return (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.25rem' }}>
                              <div style={{ width: '80px', height: '4px', borderRadius: '2px', background: theme === 'dark' ? '#2a2825' : '#e8e2d9', overflow: 'hidden' }}>
                                <div style={{ width: pct + '%', height: '100%', borderRadius: '2px', background: pct === 100 ? '#4a6741' : '#c9a84c', transition: 'width 0.3s' }}></div>
                              </div>
                              <span style={{ fontSize: '0.65rem', color: pct === 100 ? '#4a6741' : '#8a8070' }}>{done}/{items.length}</span>
                            </div>
                          ) })()}
                        </div>
                        <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center', flexShrink: 0 }}>
                          {!isMobile && (
                            <select value={task.priority} onChange={e => handleEdit(task, 'priority', e.target.value)} style={selectStyle(pc)}>
                              <option value="">No priority</option>
                              <option value="High">High</option>
                              <option value="Medium">Medium</option>
                              <option value="Low">Low</option>
                            </select>
                          )}
                          <select value={task.status} onChange={e => handleEdit(task, 'status', e.target.value)} style={selectStyle(sc)}>
                            <option value="">No status</option>
                            <option value="Planning">Planning</option>
                            <option value="In Progress">In Progress</option>
                            <option value="Complete">Complete</option>
                          </select>
                          {!isMobile && (
                            <span style={{ fontSize: '0.65rem', padding: '0.15rem 0.5rem', borderRadius: '20px', background: theme === 'dark' ? '#2a2825' : '#f0ece0', color: '#8a8070' }}>
                              {task.company?.split(' ')[0]}
                            </span>
                          )}
                        </div>
                      </div>
                      {isExpanded && (
                        <div style={{ marginTop: '0.75rem', paddingTop: '0.75rem', borderTop: '1px solid #f0ece0' }}>
                          <div style={{ fontSize: '0.75rem', color: '#8a8070', marginBottom: '0.75rem', display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
                            {task.lead && <span>Lead: {task.lead}</span>}
                            {task.teamMembers && <span>Team: {task.teamMembers}</span>}
                            {task.dueDate && <span>Due: {task.dueDate}</span>}
                            {task.notes && <span style={{ color: theme === 'dark' ? '#a09880' : '#6b6560', fontStyle: 'italic' }}>{task.notes}</span>}
                          </div>
                          {/* Subtasks */}
                          {(() => {
                            const pid = task.rowIndex || (task.companyKey + '-' + task.name.replace(/\s+/g, '-'))
                            const items = subtasks[pid] || []
                            const doneCount = items.filter(s => s.done).length
                            const totalCount = items.length
                            return (
                              <div style={{ marginBottom: '0.75rem' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                                  <div style={{ fontSize: '0.72rem', fontWeight: '600', color: '#8a8070', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                    Subtasks {totalCount > 0 && <span style={{ fontWeight: '400' }}>({doneCount}/{totalCount})</span>}
                                  </div>
                                  {totalCount > 0 && (
                                    <div style={{ width: '60px', height: '4px', borderRadius: '2px', background: theme === 'dark' ? '#2a2825' : '#f0ece0', overflow: 'hidden' }}>
                                      <div style={{ width: (doneCount / totalCount * 100) + '%', height: '100%', borderRadius: '2px', background: '#4a6741', transition: 'width 0.3s' }}></div>
                                    </div>
                                  )}
                                </div>
                                {items.map(s => (
                                  <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.3rem 0', fontSize: '0.82rem' }}>
                                    <button onClick={() => toggleSubtask(pid, s.id)} style={{ background: 'none', border: '1.5px solid ' + (s.done ? '#4a6741' : (theme === 'dark' ? '#444' : '#ccc')), borderRadius: '4px', width: '16px', height: '16px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0, flexShrink: 0, background: s.done ? '#e8f0e8' : 'transparent' }}>
                                      {s.done && <svg width="10" height="10" viewBox="0 0 12 12" fill="none"><path d="M2 6L5 9L10 3" stroke="#4a6741" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>}
                                    </button>
                                    <span style={{ flex: 1, color: s.done ? '#8a8070' : (theme === 'dark' ? '#d4cfc6' : '#1a1814'), textDecoration: s.done ? 'line-through' : 'none' }}>{s.text}</span>
                                    <button onClick={() => deleteSubtask(pid, s.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#ccc', fontSize: '0.7rem', padding: '0 0.2rem', flexShrink: 0 }}>✕</button>
                                  </div>
                                ))}
                                {!isGuest && (
                                  <div style={{ display: 'flex', gap: '0.35rem', marginTop: '0.4rem' }}>
                                    <input value={newSubtaskText} onChange={e => setNewSubtaskText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { addSubtask(pid, newSubtaskText); e.preventDefault() } }} placeholder="Add a subtask..." style={{ flex: 1, padding: '0.3rem 0.5rem', borderRadius: '6px', border: '1px solid ' + (theme === 'dark' ? '#333' : '#e0d8cc'), fontSize: '0.78rem', outline: 'none', background: theme === 'dark' ? '#161616' : '#faf8f4', color: theme === 'dark' ? '#d4cfc6' : '#1a1814' }} />
                                    <button onClick={() => addSubtask(pid, newSubtaskText)} disabled={!newSubtaskText.trim()} style={{ padding: '0.3rem 0.6rem', borderRadius: '6px', border: 'none', background: '#0f0e0d', color: 'white', fontSize: '0.72rem', cursor: newSubtaskText.trim() ? 'pointer' : 'not-allowed', opacity: newSubtaskText.trim() ? 1 : 0.5 }}>Add</button>
                                  </div>
                                )}
                              </div>
                            )
                          })()}
                          <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                            <button onClick={() => { setActiveCommentProject(task); setCommentPanel(true); loadComments(task); loadProjectAttachments(task.rowIndex || (task.companyKey + "-" + task.name.replace(/\s+/g, "-"))) }} style={{ padding: '0.3rem 0.75rem', borderRadius: '6px', border: '1px solid #e0d8cc', background: theme === 'dark' ? '#1e1e1e' : 'white', fontSize: '0.75rem', cursor: 'pointer', color: theme === 'dark' ? '#d4cfc6' : '#3a3530', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                              <svg width="13" height="13" viewBox="0 0 14 14" fill="none"><rect x="1" y="1" width="12" height="9" rx="2" fill="#6b6560" opacity="0.7"/><path d="M3 13 L3 10 L7 10" fill="#6b6560" opacity="0.5"/><rect x="3" y="4" width="4" height="1.2" rx="0.6" fill="#f4f0e8"/><rect x="3" y="6.5" width="7" height="1.2" rx="0.6" fill="#f4f0e8" opacity="0.7"/></svg>
                              Discussion
                            </button>
                            <button onClick={() => setConfirmDelete(task)} style={{ padding: '0.3rem 0.75rem', borderRadius: '6px', border: '1px solid #fde8e8', background: '#fde8e8', fontSize: '0.75rem', cursor: 'pointer', color: '#b85c38' }}>Delete</button>
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </>
        )}

      {/* Quick Add FAB */}
      {!isGuest && !aiOpen && (
        <div style={{ position: 'fixed', bottom: isMobile ? '1rem' : '1.5rem', right: isMobile ? '4.5rem' : '5rem', zIndex: 490 }}>
          {quickAddOpen && (
            <div style={{ position: 'absolute', bottom: '52px', right: 0, background: theme === 'dark' ? '#1e1e1e' : 'white', borderRadius: '12px', boxShadow: '0 4px 24px rgba(0,0,0,0.15)', padding: '0.4rem', display: 'flex', flexDirection: 'column', gap: '0.15rem', minWidth: '160px' }}>
              <button onClick={() => { setQuickAddOpen(false); setLightTaskForm({ name: '', assignedTo: '', dueDate: '', priority: 'Medium', company: '', status: 'Not Started', notes: '', recurrence: 'none' }); setEditingLightTask(null); setShowLightTaskModal(true) }} style={{ background: 'none', border: 'none', padding: '0.55rem 0.75rem', cursor: 'pointer', fontSize: '0.82rem', color: theme === 'dark' ? '#d4cfc6' : '#1a1814', borderRadius: '8px', textAlign: 'left', display: 'flex', alignItems: 'center', gap: '0.5rem' }} onMouseEnter={e => e.target.style.background = theme === 'dark' ? '#2a2825' : '#f5f1ea'} onMouseLeave={e => e.target.style.background = 'transparent'}>
                <svg width="16" height="16" viewBox="0 0 18 18" fill="none"><rect x="2" y="1" width="14" height="16" rx="2" fill="#c9a84c" opacity="0.7"/><path d="M6 9L8.5 11.5L13 6" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg> New Task
              </button>
              <button onClick={() => { setQuickAddOpen(false); setPage('notes'); const co = selectedNoteCompany || 'Nectera Holdings'; const newNote = { id: Date.now().toString(), title: '', content: '', createdAt: new Date().toISOString(), pinned: false }; const updated = { ...notes, [co]: [newNote, ...(notes[co] || [])] }; setNotes(updated); setSelectedNoteId(newNote.id); setNoteEditTitle(''); setNoteEditContent(''); fetch('/api/notes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ company: co, notes: updated[co] }) }).catch(() => {}) }} style={{ background: 'none', border: 'none', padding: '0.55rem 0.75rem', cursor: 'pointer', fontSize: '0.82rem', color: theme === 'dark' ? '#d4cfc6' : '#1a1814', borderRadius: '8px', textAlign: 'left', display: 'flex', alignItems: 'center', gap: '0.5rem' }} onMouseEnter={e => e.target.style.background = theme === 'dark' ? '#2a2825' : '#f5f1ea'} onMouseLeave={e => e.target.style.background = 'transparent'}>
                <svg width="16" height="16" viewBox="0 0 18 18" fill="none"><rect x="2" y="1" width="12" height="16" rx="2" fill="#6b6560" opacity="0.7"/><rect x="5" y="1" width="12" height="16" rx="2" fill="#6b6560"/><rect x="7.5" y="5" width="7" height="1.5" rx="0.75" fill="#fff" opacity="0.9"/><rect x="7.5" y="8.5" width="5" height="1.5" rx="0.75" fill="#fff" opacity="0.6"/><rect x="7.5" y="12" width="6" height="1.5" rx="0.75" fill="#fff" opacity="0.4"/></svg> New Note
              </button>
              <button onClick={() => { setQuickAddOpen(false); setPage('calendar') }} style={{ background: 'none', border: 'none', padding: '0.55rem 0.75rem', cursor: 'pointer', fontSize: '0.82rem', color: theme === 'dark' ? '#d4cfc6' : '#1a1814', borderRadius: '8px', textAlign: 'left', display: 'flex', alignItems: 'center', gap: '0.5rem' }} onMouseEnter={e => e.target.style.background = theme === 'dark' ? '#2a2825' : '#f5f1ea'} onMouseLeave={e => e.target.style.background = 'transparent'}>
                <svg width="16" height="16" viewBox="0 0 18 18" fill="none"><rect x="1" y="3" width="16" height="14" rx="2" fill="#6b6560" opacity="0.7"/><rect x="1" y="3" width="16" height="5" rx="2" fill="#6b6560"/><rect x="5" y="1" width="2" height="4" rx="1" fill="#3a3530"/><rect x="11" y="1" width="2" height="4" rx="1" fill="#3a3530"/><rect x="4" y="11" width="2.5" height="2.5" rx="0.5" fill="#fff" opacity="0.8"/><rect x="7.75" y="11" width="2.5" height="2.5" rx="0.5" fill="#fff" opacity="0.5"/></svg> New Event
              </button>
            </div>
          )}
          <button onClick={() => setQuickAddOpen(!quickAddOpen)} style={{ width: '42px', height: '42px', borderRadius: '50%', background: '#c9a84c', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 12px rgba(201,168,76,0.4)', transition: 'transform 0.2s', transform: quickAddOpen ? 'rotate(45deg)' : 'none' }}>
            <svg width="18" height="18" viewBox="0 0 16 16" fill="none"><path d="M8 2V14M2 8H14" stroke="#0f0e0d" strokeWidth="2" strokeLinecap="round"/></svg>
          </button>
        </div>
      )}

      {/* AI Chat Bubble */}
      {!isGuest && (
        <div style={{ position: 'fixed', bottom: isMobile ? '1rem' : '1.5rem', right: isMobile ? '1rem' : '1.5rem', zIndex: 500, display: (activeCommentProject || (page === 'notes' && selectedNoteId)) ? 'none' : 'block' }}>
          {aiOpen && (
            <div style={noraExpanded ? { position: 'fixed', inset: 0, zIndex: 300, background: theme === 'dark' ? '#1e1e1e' : 'white', display: 'flex', flexDirection: 'column', overflow: 'hidden' } : { position: 'absolute', bottom: '60px', right: 0, ...(noraExpanded ? { position: 'fixed', inset: 0, zIndex: 300, width: '100%', maxHeight: '100%', borderRadius: 0 } : { width: isMobile ? 'calc(100vw - 2rem)' : '380px', maxHeight: '520px', borderRadius: '16px' }), background: theme === 'dark' ? '#1e1e1e' : 'white', boxShadow: '0 8px 40px rgba(0,0,0,0.18)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              {/* Header */}
              <div style={{ background: '#0f0e0d', padding: '0.9rem 1.1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: '#c9a84c', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: '700', color: theme === 'dark' ? '#e8e2d9' : '#0f0e0d' }}>N</div>
                  <div>
                    <div style={{ color: '#f5f1ea', fontSize: '0.88rem', fontWeight: '600' }}>Nora</div>
                    <div style={{ color: '#8a8070', fontSize: '0.65rem' }}>Nectera AI Assistant</div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <button onClick={() => { fetch('/api/memory?userId=' + currentUser?.id).then(r => r.json()).then(d => setNoraMemories(d.memories || [])); setShowMemoryPanel(!showMemoryPanel) }} style={{ background: showMemoryPanel ? '#c9a84c' : 'none', border: 'none', color: showMemoryPanel ? '#0f0e0d' : '#8a8070', cursor: 'pointer', padding: '0.2rem 0.35rem', display: 'flex', alignItems: 'center', fontSize: '0.8rem', lineHeight: 1, borderRadius: '4px', transition: 'all 0.15s' }} title="Nora's Memory">🧠</button>
                  <button onClick={function() { setNoraExpanded(!noraExpanded) }} style={{ background: 'none', border: 'none', color: '#f5f1ea', cursor: 'pointer', padding: '0.2rem', fontSize: '1.1rem', lineHeight: 1 }}>{noraExpanded ? '⊖' : '⊕'}</button>
                  <button onClick={function() { setAiOpen(false); setNoraExpanded(false) }} style={{ background: 'none', border: 'none', color: '#8a8070', cursor: 'pointer', fontSize: '1rem' }}>✕</button>
                </div>
              </div>
              {/* Memory Panel */}
              {showMemoryPanel && <div style={{ background: theme === 'dark' ? '#1a1a1a' : '#faf8f4', borderBottom: theme === 'dark' ? '1px solid #333' : '1px solid #e8e2d9', padding: '0.75rem 1rem', maxHeight: '200px', overflowY: 'auto' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <span style={{ fontSize: '0.75rem', fontWeight: 600, color: theme === 'dark' ? '#e8e2d9' : '#1a1814' }}>🧠 Nora's Memory</span>
                  {noraMemories.length > 0 && <button onClick={() => { fetch('/api/memory', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: currentUser?.id, action: 'clear' }) }).then(() => setNoraMemories([])) }} style={{ fontSize: '0.65rem', color: '#b85c38', background: 'none', border: 'none', cursor: 'pointer' }}>Clear all</button>}
                </div>
                {noraMemories.length === 0 ? <div style={{ fontSize: '0.72rem', color: '#8a8070', fontStyle: 'italic' }}>No memories yet. Nora will remember key details from your conversations.</div> : noraMemories.map((m, idx) => <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem', padding: '0.3rem 0', borderBottom: idx < noraMemories.length - 1 ? '1px solid #ede8df' : 'none' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: '0.72rem', color: theme === 'dark' ? '#e8e2d9' : '#1a1814', lineHeight: 1.4 }}>{m.fact}</div>
                    <div style={{ fontSize: '0.6rem', color: '#a89f91', marginTop: '0.1rem' }}>{m.date}</div>
                  </div>
                  <button onClick={() => { fetch('/api/memory', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: currentUser?.id, action: 'delete', memoryIndex: idx }) }).then(r => r.json()).then(d => setNoraMemories(d.memories || [])) }} style={{ fontSize: '0.65rem', color: '#b85c38', background: 'none', border: 'none', cursor: 'pointer', flexShrink: 0, padding: '0.1rem' }}>✕</button>
                </div>)}
              </div>}
              {/* Messages */}
              <div style={{ flex: 1, overflowY: 'auto', background: theme === 'dark' ? '#121212' : 'transparent', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem', maxHeight: noraExpanded ? 'none' : '360px' }}>
                {aiMessages.map((msg, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start' }}>
                    <div style={{ maxWidth: '85%', padding: msg.role === 'action' ? '0.75rem 0.9rem' : '0.6rem 0.85rem', borderRadius: msg.role === 'user' ? '12px 12px 2px 12px' : '12px 12px 12px 2px', border: msg.role === 'action' ? (theme === 'dark' ? '1px solid #333' : '1px solid #e0d8cc') : 'none', boxShadow: msg.role === 'action' ? '0 1px 4px rgba(0,0,0,0.06)' : 'none', background: msg.role === 'user' ? '#0f0e0d' : msg.role === 'action' ? (theme === 'dark' ? '#1e1e1e' : '#ffffff') : (theme === 'dark' ? '#2a2825' : '#f4f0e8'), color: msg.role === 'user' ? '#f5f1ea' : msg.role === 'action' ? '#1a1814' : '#1a1814', fontSize: '0.82rem', lineHeight: 1.5 }}>
                      {msg.role === 'action' ? <div style={{ padding: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.6rem', paddingBottom: '0.5rem', borderBottom: theme === 'dark' ? '1px solid #333' : '1px solid #e8e2d9' }}>
                            <span style={{ fontSize: '1rem' }}>{msg.actionType === 'calendar_create' ? '📅' : msg.actionType === 'task_create' ? '✅' : msg.actionType === 'note_create' ? '📝' : '💬'}</span>
                            <span style={{ fontWeight: 600, fontSize: '0.8rem', color: theme === 'dark' ? '#e8e2d9' : '#1a1814' }}>{msg.actionType === 'calendar_create' ? 'New Calendar Event' : msg.actionType === 'task_create' ? 'New Task' : msg.actionType === 'note_create' ? 'New Note' : 'Send Message'}</span>
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                          {Object.entries(msg.actionData).filter(([,v]) => v).map(([k,v]) => {
                            const labels = { name: 'Task', title: 'Title', date: 'Date', time: 'Time', dueDate: 'Due Date', companyKey: 'Company', company: 'Company', lead: 'Assigned To', status: 'Status', priority: 'Priority', notes: 'Notes', content: 'Content', recipientName: 'To', text: 'Message' }
                            const vals = { nectera: 'Nectera Holdings', xtract: 'Xtract Environmental', bcs: 'Bug Control Specialist', lush: 'Lush Green Landscapes' }
                            const displayVal = k === 'companyKey' ? (vals[v] || String(v)) : String(v)
                            return <div key={k} style={{ display: 'flex', gap: '0.5rem', fontSize: '0.75rem', lineHeight: 1.4 }}><span style={{ color: '#8a8070', minWidth: '5rem', flexShrink: 0 }}>{labels[k] || k}</span><span style={{ color: theme === 'dark' ? '#e8e2d9' : '#1a1814', fontWeight: 500 }}>{displayVal}</span></div>
                          })}
                          </div>
                          {msg.done === 'loading' && <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.7rem', fontSize: '0.75rem', color: '#8a8070' }}><span style={{ display: 'inline-block', width: '0.75rem', height: '0.75rem', border: '2px solid #e0d8cc', borderTopColor: '#4a6741', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />Executing...</div>}
                          {!msg.done && <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.7rem', paddingTop: '0.5rem', borderTop: theme === 'dark' ? '1px solid #333' : '1px solid #e8e2d9' }}>
                            <button onClick={async () => {
                              setAiMessages(p => p.map((m, j) => j === i ? { ...m, done: 'loading' } : m))
                              const a = { type: msg.actionType, data: msg.actionData }
                              try {
                                if (a.type === 'calendar_create') {
                                  await fetch('/api/calendar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'create', title: a.data.title, date: a.data.date, time: a.data.time || '', company: a.data.company || '', notes: a.data.notes || '', createdBy: currentUser?.name || '' }) })
                                  fetch('/api/calendar').then(r => r.json()).then(d => setCalendarEvents(Array.isArray(d) ? d : d.events || []))
                                } else if (a.type === 'task_create') {
                                  await fetch('/api/tasks/create', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ companyKey: a.data.companyKey || 'nectera', name: a.data.name, lead: a.data.lead || '', status: a.data.status || 'Not Started', priority: a.data.priority || 'Medium', dueDate: a.data.dueDate || '', notes: a.data.notes || '' }) })
                                  fetch('/api/tasks?company=all').then(r => r.json()).then(d => setTasks(d.tasks || []))
                                } else if (a.type === 'note_create') {
                                  const co = a.data.company || 'Nectera Holdings'
                                  const cur = notes[co] || []
                                  const nn = { id: Date.now(), title: a.data.title, content: a.data.content || '', date: new Date().toISOString().split('T')[0] }
                                  await fetch('/api/notes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ company: co, notes: [nn, ...cur] }) })
                                  setNotes(p => ({ ...p, [co]: [nn, ...cur] }))
                                } else if (a.type === 'message_send') {
                                  const rec = employees.find(e => e.name.toLowerCase().includes(a.data.recipientName.toLowerCase()))
                                  if (rec) {
                                    const convos = await fetch('/api/messages?action=conversations&userId=' + currentUser.id).then(r => r.json())
                                    const ex = convos.find(c => c.members.includes(String(rec.id)) && c.members.includes(String(currentUser.id)))
                                    if (ex) await fetch('/api/messages', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'send_message', convoId: ex.id, senderId: currentUser.id, senderName: currentUser.name, text: a.data.text }) })
                                  }
                                }
                                setAiMessages(p => p.map((m, j) => j === i ? { ...m, done: 'confirmed' } : m))
                                setAiMessages(p => [...p, { role: 'assistant', content: '✓ Done! Action completed successfully.\n\n—Nora' }])
                              } catch(err) {
                                setAiMessages(p => p.map((m, j) => j === i ? { ...m, done: 'error' } : m))
                                setAiMessages(p => [...p, { role: 'assistant', content: 'Sorry, there was an error. Please try again.\n\n—Nora' }])
                              }
                            }} style={{ padding: '0.4rem 1.2rem', borderRadius: '6px', border: 'none', background: '#4a6741', color: 'white', fontSize: '0.75rem', cursor: 'pointer', fontWeight: 600, transition: 'opacity 0.15s' }}>✓ Confirm</button>
                            <button onClick={() => {
                              setAiMessages(p => p.map((m, j) => j === i ? { ...m, done: 'cancelled' } : m))
                              setAiMessages(p => [...p, { role: 'assistant', content: 'No problem, cancelled that action.\n\n—Nora' }])
                            }} style={{ padding: '0.4rem 1.2rem', borderRadius: '6px', border: theme === 'dark' ? '1px solid #333' : '1px solid #e0d8cc', background: 'transparent', color: '#8a8070', fontSize: '0.75rem', cursor: 'pointer', fontWeight: 500, transition: 'opacity 0.15s' }}>✗ Cancel</button>
                          </div>}
                          {msg.done === 'confirmed' && <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginTop: '0.6rem', paddingTop: '0.5rem', borderTop: theme === 'dark' ? '1px solid #333' : '1px solid #e8e2d9', fontSize: '0.75rem', color: '#4a6741', fontWeight: 500 }}><span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '1rem', height: '1rem', borderRadius: '50%', background: '#4a6741', color: 'white', fontSize: '0.6rem' }}>✓</span> Action completed</div>}
                          {msg.done === 'cancelled' && <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginTop: '0.6rem', paddingTop: '0.5rem', borderTop: theme === 'dark' ? '1px solid #333' : '1px solid #e8e2d9', fontSize: '0.75rem', color: '#8a8070' }}>Cancelled</div>}
                          {msg.done === 'error' && <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginTop: '0.6rem', paddingTop: '0.5rem', borderTop: theme === 'dark' ? '1px solid #333' : '1px solid #e8e2d9', fontSize: '0.75rem', color: '#b85c38' }}>⚠ Error — try again</div>}
                        </div> : msg.role === 'assistant' ? renderMarkdown(msg.content) : msg.content}
                    </div>
                  </div>
                ))}
                {aiLoading && (
                  <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
                    <div style={{ padding: '0.6rem 0.85rem', borderRadius: '12px 12px 12px 2px', background: theme === 'dark' ? '#2a2825' : '#f4f0e8', fontSize: '0.82rem', color: '#8a8070' }}>Thinking...</div>
                  </div>
                )}
              </div>
              {/* Input */}
              <div style={{ padding: '0.75rem', borderTop: '1px solid #f0ece0', display: 'flex', gap: '0.5rem' }}>
                <input
                  value={aiInput}
                  onChange={e => setAiInput(e.target.value)}
                  onKeyDown={async e => {
                    if (e.key === 'Enter' && aiInput.trim() && !aiLoading) {
                      const userMsg = { role: 'user', content: aiInput.trim() }
                      const newMessages = [...aiMessages, userMsg]
                      setAiMessages(newMessages)
                      setAiInput('')
                      setAiLoading(true)
                      try {
                        const context = {
                          financials: data.map(s => s.company + ': Revenue $' + getMetric(s.report, 'Total Income').toLocaleString() + ', Expenses $' + getMetric(s.report, 'Total Expenses').toLocaleString() + ', Net $' + getMetric(s.report, 'Net Income').toLocaleString()).join(' | '),
                          projects: tasks.slice(0, 30).map(t => t.name + ' (' + t.company + ') - ' + t.status + (t.dueDate ? ' due ' + t.dueDate : '')).join(', '),
                          tasks: lightTasks.slice(0, 20).map(t => t.name + ' - ' + t.status + (t.assignedTo ? ' assigned to ' + t.assignedTo : '') + (t.dueDate ? ' due ' + t.dueDate : '')).join(', '),
                          team: employees.map(e => e.name + ' (' + e.role + ', ' + e.company + ')').join(', '),
                          notes: Object.entries(notes).map(([co, ns]) => co + ': ' + (ns || []).map(n => n.title).join(', ')).join(' | '),
                          calendar: calendarEvents.map(e => e.title + ' on ' + e.date + (e.company ? ' (' + e.company + ')' : '')).join(', '),
                        }
                        const apiMessages = newMessages.filter(m => m.role === 'user' || (m.role === 'assistant' && newMessages.indexOf(m) > 0)).map(m => ({ role: m.role, content: m.content }))
                        const res = await fetch('/api/ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: apiMessages, context, userId: currentUser?.id }) })
                        const d = await res.json()
                        setAiMessages(prev => {
                          let content = d.reply
                          let actionData = d.action || null
                          if (!actionData) {
                            const am = content.match(/\[ACTION:(\w+):(\{.*\})\]/)
                            if (am) { try { actionData = { type: am[1], data: JSON.parse(am[2]) }; content = content.replace(am[0], '').trim() } catch(e) {} }
                          }
                          const msgs = [...prev, { role: 'assistant', content }]
                          if (actionData) msgs.push({ role: 'action', actionType: actionData.type, actionData: actionData.data })
                          return msgs
                        })
                      } catch(err) {
                        setAiMessages(prev => [...prev, { role: 'assistant', content: 'Sorry, I ran into an error. Please try again.' }])
                      }
                      setAiLoading(false)
                    }
                  }}
                  placeholder="Ask Nora anything..."
                  style={{ flex: 1, padding: '0.5rem 0.75rem', borderRadius: '8px', border: theme === 'dark' ? '1px solid #333' : '1px solid #e0d8cc', fontSize: '0.82rem', outline: 'none', fontFamily: 'inherit', color: '#1a1814' }}
                />
                <button onClick={function() {
                  if (isListening) {
                    window._noraRecognition && window._noraRecognition.stop()
                    setIsListening(false)
                    return
                  }
                  var SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
                  if (!SpeechRecognition) { alert('Speech recognition not supported in this browser'); return }
                  var recognition = new SpeechRecognition()
                  window._noraRecognition = recognition
                  recognition.continuous = false
                  recognition.interimResults = true
                  recognition.lang = 'en-US'
                  recognition.onresult = function(event) {
                    var transcript = ''
                    for (var i = 0; i < event.results.length; i++) {
                      transcript += event.results[i][0].transcript
                    }
                    setAiInput(transcript)
                  }
                  recognition.onend = function() { setIsListening(false) }
                  recognition.onerror = function() { setIsListening(false) }
                  recognition.start()
                  setIsListening(true)
                }} style={{ background: isListening ? '#b85c38' : 'none', border: isListening ? 'none' : '1px solid #e0d8cc', borderRadius: '8px', cursor: 'pointer', padding: '0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="5.5" y="1" width="5" height="9" rx="2.5" fill={isListening ? '#fff' : '#8a8070'}/><path d="M3 7.5C3 10.26 5.24 12.5 8 12.5C10.76 12.5 13 10.26 13 7.5" stroke={isListening ? '#fff' : '#8a8070'} strokeWidth="1.5" strokeLinecap="round"/><line x1="8" y1="12.5" x2="8" y2="15" stroke={isListening ? '#fff' : '#8a8070'} strokeWidth="1.5" strokeLinecap="round"/></svg>
                </button>
                <button onClick={async () => {
                  if (!aiInput.trim() || aiLoading) return
                  const userMsg = { role: 'user', content: aiInput.trim() }
                  const newMessages = [...aiMessages, userMsg]
                  setAiMessages(newMessages)
                  setAiInput('')
                  setAiLoading(true)
                  try {
                    const context = {
                      financials: data.map(s => s.company + ': Revenue $' + getMetric(s.report, 'Total Income').toLocaleString() + ', Expenses $' + getMetric(s.report, 'Total Expenses').toLocaleString() + ', Net $' + getMetric(s.report, 'Net Income').toLocaleString()).join(' | '),
                      projects: tasks.slice(0, 30).map(t => t.name + ' (' + t.company + ') - ' + t.status + (t.dueDate ? ' due ' + t.dueDate : '')).join(', '),
                      tasks: lightTasks.slice(0, 20).map(t => t.name + ' - ' + t.status + (t.assignedTo ? ' assigned to ' + t.assignedTo : '') + (t.dueDate ? ' due ' + t.dueDate : '')).join(', '),
                      team: employees.map(e => e.name + ' (' + e.role + ', ' + e.company + ')').join(', '),
                      notes: Object.entries(notes).map(([co, ns]) => co + ': ' + (ns || []).map(n => n.title).join(', ')).join(' | '),
                      calendar: calendarEvents.map(e => e.title + ' on ' + e.date + (e.company ? ' (' + e.company + ')' : '')).join(', '),
                    }
                    const apiMessages = newMessages.filter(m => m.role === 'user' || (m.role === 'assistant' && newMessages.indexOf(m) > 0)).map(m => ({ role: m.role, content: m.content }))
                    const res = await fetch('/api/ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: apiMessages, context, userId: currentUser?.id }) })
                    const d = await res.json()
                    setAiMessages(prev => {
                          let content = d.reply
                          let actionData = d.action || null
                          if (!actionData) {
                            const am = content.match(/\[ACTION:(\w+):(\{.*\})\]/)
                            if (am) { try { actionData = { type: am[1], data: JSON.parse(am[2]) }; content = content.replace(am[0], '').trim() } catch(e) {} }
                          }
                          const msgs = [...prev, { role: 'assistant', content }]
                          if (actionData) msgs.push({ role: 'action', actionType: actionData.type, actionData: actionData.data })
                          return msgs
                        })
                  } catch(err) {
                    setAiMessages(prev => [...prev, { role: 'assistant', content: 'Sorry, I ran into an error. Please try again.' }])
                  }
                  setAiLoading(false)
                }} style={{ padding: '0.5rem 0.75rem', borderRadius: '8px', border: 'none', background: '#0f0e0d', color: 'white', cursor: 'pointer', fontSize: '0.82rem', fontWeight: '500', opacity: aiLoading ? 0.5 : 1 }}>↑</button>
              </div>
            </div>
          )}
          {/* Bubble button */}
          <button onClick={() => setAiOpen(!aiOpen)} style={{ width: '52px', height: '52px', borderRadius: '50%', background: '#0f0e0d', border: '2px solid #c9a84c', color: '#c9a84c', fontSize: '1.3rem', cursor: 'pointer', boxShadow: '0 4px 16px rgba(0,0,0,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'transform 0.2s', fontWeight: '700', fontFamily: "'DM Serif Display', serif" }}>
            {aiOpen ? '✕' : 'N'}
          </button>
        </div>
      )}

      {confirmDelete && (
        <div style={{ position: 'fixed', inset: 0, background: theme === 'dark' ? 'rgba(0,0,0,0.7)' : 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', borderRadius: '8px', padding: '1.75rem', width: '400px', maxWidth: '90vw' }}>
            <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1rem' }}>Delete Task?</h3>
            <p style={{ color: '#8a8070', fontSize: '0.85rem', marginBottom: '1.5rem' }}>
              "{confirmDelete.name}" will be permanently removed from the spreadsheet. This cannot be undone.
            </p>
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
              <button onClick={() => setConfirmDelete(null)} style={{ padding: '0.5rem 1rem', borderRadius: '4px', border: '1px solid #e0d8cc', background: theme === 'dark' ? '#1e1e1e' : 'white', cursor: 'pointer', fontSize: '0.85rem' }}>Cancel</button>
              <button onClick={() => handleDelete(confirmDelete)} style={{ padding: '0.5rem 1.25rem', borderRadius: '4px', border: 'none', background: '#b85c38', color: 'white', cursor: 'pointer', fontSize: '0.85rem', fontWeight: '500' }}>Delete</button>
            </div>
          </div>
        </div>
      )}

      {reportModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', borderRadius: '8px', width: '700px', maxWidth: '100%', maxHeight: '85vh', display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1.25rem 1.5rem', borderBottom: theme === 'dark' ? '1px solid #333' : '1px solid #e0d8cc' }}>
              <div>
                <div style={{ fontWeight: '600', fontSize: '1rem' }}>{reportData ? reportData.title : '...'}</div>
                <div style={{ fontSize: '0.75rem', color: '#8a8070' }}>{reportData ? reportData.company : ''} · {selectedYear}</div>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                {reportData && <button onClick={exportReportPDF} style={{ padding: '0.3rem 0.6rem', borderRadius: '4px', border: '1px solid #e0d8cc', background: theme === 'dark' ? '#1e1e1e' : 'white', fontSize: '0.75rem', cursor: 'pointer', color: theme === 'dark' ? '#d4cfc6' : '#3a3530', display: 'flex', alignItems: 'center', gap: '0.35rem' }}><svg width="15" height="15" viewBox="0 0 16 16" fill="none" style={{display:"block",flexShrink:0}}><rect x="2" y="1" width="9" height="12" rx="1.5" fill="#6b6560" opacity="0.7"/><rect x="4" y="1" width="9" height="12" rx="1.5" fill="#6b6560"/><rect x="9" y="1" width="4" height="4" rx="0" fill="#3a3530" opacity="0.4"/><rect x="6" y="7" width="5" height="1" rx="0.5" fill="#f4f0e8" opacity="0.9"/><rect x="6" y="9.5" width="3" height="1" rx="0.5" fill="#f4f0e8" opacity="0.6"/><circle cx="12" cy="12" r="3.5" fill="#c9a84c"/><path d="M12 10.5 L12 13.5 M10.5 12 L13.5 12" stroke="#0f0e0d" strokeWidth="1.2" strokeLinecap="round"/></svg></button>}
                <button onClick={() => { setReportModal(null); setReportData(null) }} style={{ background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer', color: '#8a8070' }}>X</button>
              </div>
            </div>
            <div style={{ overflowY: 'auto', padding: '1rem 1.5rem' }}>
              {loadingReport && <p style={{ color: '#8a8070', textAlign: 'center', padding: '2rem' }}>Loading report...</p>}
              {reportData && reportData.rows && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.1rem' }}>
                  {reportData.rows.map((row, i) => (
                    <div key={i} style={{
                      display: 'flex', justifyContent: 'space-between', padding: '0.3rem 0.5rem',
                      paddingLeft: (0.5 + (row.depth || 0) * 1.25) + 'rem',
                      borderRadius: '3px',
                      background: row.isHeader ? '#f5f1ea' : row.isTotal ? '#f0ece0' : 'transparent',
                      fontWeight: row.isTotal || row.isHeader ? '600' : '400',
                      fontSize: row.isHeader ? '0.7rem' : '0.82rem',
                      textTransform: row.isHeader ? 'uppercase' : 'none',
                      letterSpacing: row.isHeader ? '0.06em' : 'normal',
                      borderTop: row.isTotal ? '1px solid #e0d8cc' : 'none',
                      gap: '1rem',
                    }}>
                      <span style={{ color: row.isHeader ? '#8a8070' : '#0f0e0d', flex: 1 }}>{row.label}</span>
                      {row.isAging && row.isTotal && (
                        <div style={{ display: 'flex', gap: '1rem', fontSize: '0.78rem', fontWeight: '600', borderTop: '2px solid #0f0e0d', paddingTop: '0.3rem' }}>
                          <span style={{ color: '#4a6741', minWidth: '70px', textAlign: 'right' }}>${row.current.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          <span style={{ color: '#9a6a20', minWidth: '70px', textAlign: 'right' }}>${row.over30.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          <span style={{ color: '#b85c38', minWidth: '70px', textAlign: 'right' }}>${row.over60.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          <span style={{ color: '#b85c38', minWidth: '70px', textAlign: 'right' }}>${row.over90.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          <span style={{ color: '#8b0000', minWidth: '70px', textAlign: 'right' }}>${row.over91.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          <span style={{ color: theme === 'dark' ? '#e8e2d9' : '#0f0e0d', minWidth: '70px', textAlign: 'right' }}>${row.value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        </div>
                      )}
                      {row.isAging && !row.colHeaders && !row.isTotal && (
                        <div style={{ display: 'flex', gap: '1rem', fontSize: '0.78rem' }}>
                          <span style={{ color: '#4a6741', minWidth: '70px', textAlign: 'right' }}>{row.current > 0 ? '$' + row.current.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '-'}</span>
                          <span style={{ color: row.over30 > 0 ? '#9a6a20' : '#ccc', minWidth: '70px', textAlign: 'right' }}>{row.over30 > 0 ? '$' + row.over30.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '-'}</span>
                          <span style={{ color: row.over60 > 0 ? '#b85c38' : '#ccc', minWidth: '70px', textAlign: 'right' }}>{row.over60 > 0 ? '$' + row.over60.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '-'}</span>
                          <span style={{ color: row.over90 > 0 ? '#b85c38' : '#ccc', minWidth: '70px', textAlign: 'right' }}>{row.over90 > 0 ? '$' + row.over90.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '-'}</span>
                          <span style={{ color: row.over91 > 0 ? '#8b0000' : '#ccc', minWidth: '70px', textAlign: 'right' }}>{row.over91 > 0 ? '$' + row.over91.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '-'}</span>
                          <span style={{ color: theme === 'dark' ? '#e8e2d9' : '#0f0e0d', fontWeight: '600', minWidth: '70px', textAlign: 'right' }}>${row.value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        </div>
                      )}
                      {row.isAging && row.colHeaders && (
                        <div style={{ display: 'flex', gap: '1rem', fontSize: '0.68rem', color: '#8a8070', fontWeight: '600' }}>
                          <span style={{ minWidth: '70px', textAlign: 'right' }}>Current</span>
                          <span style={{ minWidth: '70px', textAlign: 'right' }}>1-30</span>
                          <span style={{ minWidth: '70px', textAlign: 'right' }}>31-60</span>
                          <span style={{ minWidth: '70px', textAlign: 'right' }}>61-90</span>
                          <span style={{ minWidth: '70px', textAlign: 'right' }}>91+</span>
                          <span style={{ minWidth: '70px', textAlign: 'right' }}>Total</span>
                        </div>
                      )}
                      {!row.isAging && row.value !== null && <span style={{ color: row.value < 0 ? '#b85c38' : '#0f0e0d', fontVariantNumeric: 'tabular-nums' }}>{row.value < 0 ? '-$' : '$'}{Math.abs(row.value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}


        

        {!drilldown && page === 'tasks' && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.25rem' }}>
              <h1 style={{ fontSize: isMobile ? '1.4rem' : '1.8rem', margin: 0, color: theme === 'dark' ? '#e8e2d9' : undefined }}>Tasks</h1>
              {!isGuest && <button onClick={() => { setLightTaskForm({ name: '', assignedTo: '', dueDate: '', priority: 'Medium', company: '', status: 'Not Started', notes: '', recurrence: 'none' }); setEditingLightTask(null); setShowLightTaskModal(true) }} style={{ padding: isMobile ? '0.4rem 0.75rem' : '0.5rem 1.25rem', borderRadius: '8px', border: 'none', background: '#0f0e0d', color: 'white', cursor: 'pointer', transition: 'transform 0.15s, opacity 0.15s', fontSize: isMobile ? '0.75rem' : '0.85rem', fontWeight: '500' }}>
                + Task
              </button>}
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
              {['all', 'Not Started', 'In Progress', 'Blocked', 'Complete'].map(f => (
                <button key={f} onClick={() => setLightTaskFilter(f)} style={{ padding: '0.3rem 0.75rem', borderRadius: '20px', border: theme === 'dark' ? '1px solid #333' : '1px solid #e0d8cc', background: lightTaskFilter === f ? '#0f0e0d' : 'white', color: lightTaskFilter === f ? 'white' : '#3a3530', fontSize: '0.75rem', cursor: 'pointer' }}>
                  {f === 'all' ? 'All' : f}
                </button>
              ))}
            </div>
            {lightTasks.length === 0 && (
              <div style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', border: 'none', borderRadius: '12px', boxShadow: '0 2px 12px rgba(0,0,0,0.06)', padding: '3rem', textAlign: 'center', color: '#8a8070' }}>
                <div style={{ fontSize: '2rem', marginBottom: '0.75rem' }}>✅</div>
                <div style={{ fontSize: '0.9rem', marginBottom: '0.5rem' }}>No tasks yet</div>
                <div style={{ fontSize: '0.8rem' }}>Click "+ Task" to get started</div>
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {lightTasks.filter(t => lightTaskFilter === 'all' || t.status === lightTaskFilter).map((task, idx) => {
                const isOverdue = task.dueDate && new Date(task.dueDate) < new Date() && task.status !== 'Complete'
                const priorityColor = task.priority === 'High' ? '#b85c38' : task.priority === 'Medium' ? '#9a6a20' : '#4a6741'
                return (
                  <div key={idx} style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', border: 'none', borderRadius: '12px', boxShadow: '0 2px 12px rgba(0,0,0,0.06)', padding: '1rem 1.25rem' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem' }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.35rem' }}>
                          <span style={{ fontWeight: '600', fontSize: '0.9rem', color: task.status === 'Complete' ? '#8a8070' : '#0f0e0d', textDecoration: task.status === 'Complete' ? 'line-through' : 'none' }}>{task.name}</span>
                          <span style={{ fontSize: '0.65rem', padding: '0.1rem 0.4rem', borderRadius: '20px', background: theme === 'dark' ? '#2a2825' : '#f0ece0', color: priorityColor, fontWeight: '600' }}>{task.priority}</span>
                          {isOverdue && <span style={{ fontSize: '0.65rem', padding: '0.1rem 0.4rem', borderRadius: '20px', background: '#fde8e8', color: '#b85c38', fontWeight: '600' }}>Overdue</span>}
                        </div>
                        <div style={{ display: 'flex', gap: '1rem', fontSize: '0.75rem', color: '#8a8070', flexWrap: 'wrap' }}>
                          {task.assignedTo && <span>👤 {task.assignedTo}</span>}
                          {task.dueDate && <span style={{ color: isOverdue ? '#b85c38' : '#8a8070' }}>📅 {task.dueDate}</span>}
                          {task.company && <span>🏢 {task.company.split(' ')[0]}</span>}
                          <span style={{ padding: '0.05rem 0.4rem', borderRadius: '20px', background: task.status === 'Complete' ? '#e8f0e8' : task.status === 'Blocked' ? '#fde8e8' : task.status === 'In Progress' ? '#fdf3e0' : '#f0ece0', color: task.status === 'Complete' ? '#4a6741' : task.status === 'Blocked' ? '#b85c38' : task.status === 'In Progress' ? '#9a6a20' : '#8a8070' }}>{task.status}</span>
                          {task.recurrence && task.recurrence !== 'none' && <span style={{ fontSize: '0.65rem', padding: '0.1rem 0.4rem', borderRadius: '20px', background: theme === 'dark' ? '#2a2825' : '#f0ece0', color: '#8a8070' }}>{task.recurrence === 'daily' ? '\u21BB Daily' : task.recurrence === 'weekly' ? '\u21BB Weekly' : '\u21BB Monthly'}</span>}
                        </div>
                        {task.notes && <div style={{ fontSize: '0.78rem', color: '#8a8070', marginTop: '0.4rem', fontStyle: 'italic' }}>{task.notes}</div>}
                      </div>
                      <div style={{ display: 'flex', gap: '0.4rem', flexShrink: 0 }}>
                        <button onClick={() => { const newStatus = task.status === 'Complete' ? 'Not Started' : 'Complete'; const updated = lightTasks.map((t, j) => j === idx ? { ...t, status: newStatus } : t); setLightTasks(updated); fetch('/api/lighttasks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tasks: updated }) }).catch(() => {}) }} style={{ padding: '0.25rem 0.6rem', borderRadius: '4px', border: task.status === 'Complete' ? '1px solid #fdf3e0' : '1px solid #e8f0e8', background: task.status === 'Complete' ? '#fdf3e0' : '#e8f0e8', fontSize: '0.7rem', cursor: 'pointer', color: task.status === 'Complete' ? '#9a6a20' : '#4a6741' }}>{task.status === 'Complete' ? 'Undo' : '✓ Done'}</button>
                        <button onClick={() => { setLightTaskForm(task); setEditingLightTask(idx); setShowLightTaskModal(true) }} style={{ padding: '0.25rem 0.6rem', borderRadius: '4px', border: '1px solid #e0d8cc', background: theme === 'dark' ? '#1e1e1e' : 'white', fontSize: '0.7rem', cursor: 'pointer' }}>Edit</button>
                        <button onClick={() => deleteLightTask(idx)} style={{ padding: '0.25rem 0.6rem', borderRadius: '4px', border: '1px solid #fde8e8', background: '#fde8e8', fontSize: '0.7rem', cursor: 'pointer', color: '#b85c38' }}>✕</button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </>
        )}

        {!drilldown && page === 'goals' && !isDeveloper && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <h1 style={{ fontSize: isMobile ? '1.4rem' : '1.8rem', margin: 0, fontFamily: "'DM Serif Display', serif", fontWeight: '400' }}>Goals</h1>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <select value={selectedYear} onChange={function(e) { setSelectedYear(e.target.value) }} style={{ padding: '0.35rem 0.75rem', borderRadius: '4px', border: '1px solid #e0d8cc', background: theme === 'dark' ? '#1e1e1e' : 'white', fontSize: '0.85rem', cursor: 'pointer' }}>
                  <option value="2026">2026</option><option value="2025">2025</option><option value="2024">2024</option>
                </select>
                <button onClick={function() { if (editingGoals) { fetch('/api/goals', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(goalDrafts) }).then(function(r) { return r.json() }).then(function(g) { setGoals(g); setEditingGoals(false) }) } else { setGoalDrafts({...goals}); setEditingGoals(true) } }} style={{ padding: '0.35rem 0.75rem', borderRadius: '8px', border: theme === 'dark' ? '1px solid #333' : '1px solid #ede8df', background: editingGoals ? '#c9a84c' : 'white', color: editingGoals ? '#0f0e0d' : '#3a3530', fontSize: '0.8rem', cursor: 'pointer', fontWeight: '500' }}>{editingGoals ? 'Save Goals' : 'Edit Goals'}</button>
                {editingGoals && <button onClick={function() { setEditingGoals(false) }} style={{ padding: '0.35rem 0.75rem', borderRadius: '8px', border: '1px solid #ede8df', background: theme === 'dark' ? '#1e1e1e' : 'white', fontSize: '0.8rem', cursor: 'pointer', color: '#8a8070' }}>Cancel</button>}
              </div>
            </div>
            <p style={{ color: '#8a8070', marginBottom: '1.5rem', fontSize: '0.85rem' }}>{selectedYear} Annual Targets · Track progress against your financial goals</p>

            {(() => {
              const yr = selectedYear
              const companiesConfig = [
                { key: 'consolidated', label: 'Nectera Holdings', color: '#c9a84c' },
                { key: 'xtract', label: 'Xtract Environmental Services', color: '#4a6741' },
                { key: 'bcs', label: 'Bug Control Specialist', color: '#3d5a6e' },
                { key: 'lush', label: 'Lush Green Landscapes', color: '#8a6d3b' },
              ]
              const defaultMetrics = [
                { key: 'revenue', label: 'Revenue', dataKey: 'Total Income', unit: 'dollar' },
                { key: 'netMargin', label: 'Net Margin', dataKey: 'netMargin', unit: 'percent' },
              ]
              var customMetrics = goals._customMetrics || []
              var allMetricsForComp = function(compKey) {
                var defaults = defaultMetrics.map(function(m) { return { ...m, isCustom: false, unit: m.unit || 'dollar' } })
                var customs = customMetrics.filter(function(m) { return m.company === compKey || m.company === 'all' }).map(function(m) { return { key: m.key, label: m.label, dataKey: null, isCustom: true, unit: m.unit || 'dollar' } })
                return defaults.concat(customs)
              }

              const getActual = function(compKey, metricDataKey) {
                try {
                if (compKey === 'consolidated') {
                  return data.reduce(function(sum, s) {
                    if (!s || !s.report) return sum
                    if (metricDataKey === 'Total Income') return sum + getMetric(s.report, 'Total Income')
                    if (metricDataKey === 'Net Income') return sum + getMetric(s.report, 'Net Income')
                    return sum
                  }, 0)
                }
                var match = data.find(function(s) {
                  return (s.company || s.name || '').toLowerCase().includes(compKey === 'xtract' ? 'xtract' : compKey === 'bcs' ? 'bug' : 'lush')
                })
                if (!match) return 0
                return getMetric(match.report, metricDataKey)
                } catch(e) { return 0 }
              }

              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                  {companiesConfig.map(function(comp) {
                    return (
                      <div key={comp.key} style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', borderRadius: '12px', boxShadow: theme === 'dark' ? '0 2px 12px rgba(0,0,0,0.3)' : '0 2px 12px rgba(0,0,0,0.06)', padding: '1.25rem', borderLeft: '4px solid ' + comp.color }}>
                        <div style={{ fontWeight: '600', fontSize: '1rem', marginBottom: '1rem', color: theme === 'dark' ? '#e8e2d9' : '#0f0e0d' }}>{comp.label}</div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                          {allMetricsForComp(comp.key).map(function(metric) {
                            var goalKey = yr + '_' + comp.key + '_' + metric.key
                            var target = goals[goalKey] || 0
                            if (comp.key === 'consolidated' && metric.key === 'revenue') {
                              var subRevTarget = (goals[yr + '_xtract_revenue'] || 0) + (goals[yr + '_bcs_revenue'] || 0) + (goals[yr + '_lush_revenue'] || 0)
                              if (subRevTarget > 0) target = subRevTarget
                            }
                            if (comp.key === 'consolidated' && metric.key === 'netMargin') {
                              var xRev = goals[yr + '_xtract_revenue'] || 0
                              var bRev = goals[yr + '_bcs_revenue'] || 0
                              var lRev = goals[yr + '_lush_revenue'] || 0
                              var totalRev = xRev + bRev + lRev
                              if (totalRev > 0) {
                                var xMargin = goals[yr + '_xtract_netMargin'] || 0
                                var bMargin = goals[yr + '_bcs_netMargin'] || 0
                                var lMargin = goals[yr + '_lush_netMargin'] || 0
                                target = parseFloat(((xRev * xMargin + bRev * bMargin + lRev * lMargin) / totalRev).toFixed(1))
                              }
                            }
                            var actual = metric.isCustom ? 0 : metric.dataKey === 'netMargin' ? (function() { var rev = getActual(comp.key, 'Total Income'); var net = getActual(comp.key, 'Net Income'); return rev > 0 ? parseFloat(((net / rev) * 100).toFixed(1)) : 0 })() : getActual(comp.key, metric.dataKey)
                            var pct = target > 0 ? Math.min((actual / target) * 100, 150) : 0
                            var displayPct = target > 0 ? ((actual / target) * 100).toFixed(1) : '0.0'
                            var barColor = pct >= 100 ? '#4a6741' : pct >= 75 ? '#c9a84c' : pct >= 50 ? '#d4804e' : '#b85c38'

                            if (editingGoals) {
                              return (
                                <div key={metric.key}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                                    <span style={{ fontSize: '0.8rem', color: theme === 'dark' ? '#d4cfc6' : '#3a3530', fontWeight: '500' }}>{metric.label} Target</span>
                                    <span style={{ fontSize: '0.8rem', color: '#8a8070' }}>{metric.isCustom ? '' : metric.unit === 'percent' ? 'Current: ' + actual + '%' : 'Current: ' + fmt(actual)}</span>
                                      <button onClick={function() { var nd = {...goalDrafts}; delete nd[goalKey]; if (metric.isCustom) { nd._customMetrics = (nd._customMetrics || []).filter(function(m) { return m.key !== metric.key }) }; setGoalDrafts(nd) }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#b85c38', fontSize: '0.75rem', padding: '0' }}>remove</button>
                                  </div>
                                  <input type="number" value={goalDrafts[goalKey] || ''} onChange={function(e) { var nd = {...goalDrafts}; nd[goalKey] = e.target.value ? parseFloat(e.target.value) : 0; setGoalDrafts(nd) }} placeholder={metric.unit === 'percent' || (!metric.isCustom && metric.dataKey === 'netMargin') ? 'Enter target %' : 'Enter target amount'} style={{ width: '100%', padding: '0.5rem 0.75rem', borderRadius: '6px', border: theme === 'dark' ? '1px solid #333' : '1px solid #e0d8cc', fontSize: '0.85rem', boxSizing: 'border-box' }} />
                                </div>
                              )
                            }

                            if (!target) return null

                            return (
                              <div key={metric.key}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.3rem' }}>
                                  <span style={{ fontSize: '0.8rem', color: theme === 'dark' ? '#d4cfc6' : '#3a3530', fontWeight: '500' }}>{metric.label}</span>
                                  <span style={{ fontSize: '0.75rem', color: '#8a8070' }}>{metric.unit === 'percent' ? actual + '% / ' + target + '%' : fmt(actual) + ' / ' + fmt(target)}</span>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                  <div style={{ flex: 1, height: '10px', background: theme === 'dark' ? '#2a2825' : '#f0ece0', borderRadius: '5px', overflow: 'hidden' }}>
                                    <div style={{ width: Math.min(pct, 100) + '%', height: '100%', background: barColor, borderRadius: '5px', transition: 'width 0.5s ease' }} />
                                  </div>
                                  <span style={{ fontSize: '0.8rem', fontWeight: '600', color: barColor, minWidth: '50px', textAlign: 'right' }}>{displayPct}%</span>
                                </div>
                              </div>
                            )
                          })}
                          {editingGoals && (
                            <button onClick={function() { var name = prompt('Goal name (e.g. EBITDA, Headcount, Gross Margin):'); if (!name) return; var type = prompt('Goal type: enter dollar or percent'); if (!type) type = 'dollar'; var isDollar = type.toLowerCase().indexOf('p') === -1; var key = name.toLowerCase().replace(/[^a-z0-9]/g, '_'); var nd = {...goalDrafts}; var cm = nd._customMetrics || []; cm.push({ key: key, label: name, company: comp.key, unit: isDollar ? 'dollar' : 'percent' }); nd._customMetrics = cm; setGoalDrafts(nd) }} style={{ padding: '0.4rem 0.75rem', borderRadius: '6px', border: '1px dashed #d4cfc8', background: 'transparent', fontSize: '0.8rem', cursor: 'pointer', color: '#8a8070', width: '100%', textAlign: 'center', marginTop: '0.25rem' }}>+ Add Custom Goal</button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                  {!editingGoals && Object.keys(goals).length === 0 && (
                    <div style={{ textAlign: 'center', padding: '3rem', color: '#8a8070' }}>
                      <p style={{ fontSize: '1rem', marginBottom: '0.5rem' }}>No goals set yet</p>
                      <p style={{ fontSize: '0.85rem' }}>Click "Edit Goals" to set your annual revenue and net income targets</p>
                    </div>
                  )}
                </div>
              )
            })()}
          </>
        )}

        {!drilldown && page === 'notes' && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <h1 style={{ fontSize: isMobile ? '1.4rem' : '1.8rem', margin: 0, color: theme === 'dark' ? '#e8e2d9' : undefined }}>Notes</h1>
              {!isGuest && <button onClick={() => {
                const newNote = { id: Date.now(), title: 'Untitled', content: '', date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }), pinned: false }
                const updated = { ...notes, [selectedNoteCompany]: [newNote, ...(notes[selectedNoteCompany] || [])] }
                setNotes(updated)
                setSelectedNoteId(newNote.id)
                setNoteEditTitle('')
                setNoteEditContent('')
                fetch('/api/notes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ company: selectedNoteCompany, notes: updated[selectedNoteCompany] }) }).catch(() => {})
              }} style={{ padding: '0.5rem 1.25rem', borderRadius: '8px', border: 'none', background: '#0f0e0d', color: 'white', cursor: 'pointer', transition: 'transform 0.15s, opacity 0.15s', fontSize: '0.85rem', fontWeight: '500' }}>+ Note</button>}
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
              {['Nectera Holdings', 'Xtract Environmental Services', 'Bug Control Specialist', 'Lush Green Landscapes'].map(co => (
                <button key={co} onClick={() => { setSelectedNoteCompany(co); setSelectedNoteId(null); setNoteEditTitle(''); setNoteEditContent('') }} style={{ padding: '0.3rem 0.75rem', borderRadius: '20px', border: theme === 'dark' ? '1px solid #333' : '1px solid #e0d8cc', background: selectedNoteCompany === co ? '#0f0e0d' : 'white', color: selectedNoteCompany === co ? 'white' : '#3a3530', fontSize: '0.75rem', cursor: 'pointer', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  {co.split(' ')[0]}
                  {(notes[co] || []).length > 0 && <span style={{ fontSize: '0.6rem', background: selectedNoteCompany === co ? 'rgba(255,255,255,0.25)' : (theme === 'dark' ? '#333' : '#e8e2d9'), color: selectedNoteCompany === co ? 'white' : '#8a8070', borderRadius: '10px', padding: '0 0.35rem', minWidth: '16px', textAlign: 'center', lineHeight: '16px' }}>{(notes[co] || []).length}</span>}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: '1rem', height: isMobile ? 'calc(100vh - 200px)' : 'calc(100vh - 220px)', flexDirection: isMobile ? 'column' : 'row' }}>
              <div style={{ width: isMobile ? '100%' : '240px', flexShrink: 0, overflowY: 'auto', display: isMobile && selectedNote ? 'none' : 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {currentNotes.length === 0 && <div style={{ color: '#8a8070', fontSize: '0.8rem', padding: '1rem 0', textAlign: 'center' }}>No notes yet.<br/>Click '+ Note'</div>}
                {currentNotes.map(note => (
                  <div key={note.id} onClick={() => { setSelectedNoteId(note.id); setNoteEditTitle(note.title); setNoteEditContent(note.content) }} style={{ padding: '0.75rem', borderRadius: '6px', border: '1px solid', borderColor: selectedNoteId === note.id ? '#c9a84c' : '#e0d8cc', background: selectedNoteId === note.id ? '#fdfaf5' : 'white', cursor: 'pointer' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', marginBottom: '0.2rem' }}>
                      {note.pinned && <span style={{ fontSize: '0.65rem' }}>📌</span>}
                      <span style={{ fontWeight: '600', fontSize: '0.82rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>{note.title || 'Untitled'}</span>
                    </div>
                    <div style={{ fontSize: '0.68rem', color: '#8a8070' }}>{note.date}</div>
                    <div style={{ fontSize: '0.72rem', color: '#8a8070', marginTop: '0.2rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{(note.content || '').slice(0, 60) || 'Empty note'}</div>
                  </div>
                ))}
              </div>
              <div style={{ flex: 1, background: theme === 'dark' ? '#1e1e1e' : 'white', border: 'none', borderRadius: '12px', boxShadow: '0 2px 12px rgba(0,0,0,0.06)', display: isMobile && !selectedNote ? 'none' : 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                {!selectedNote && <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#8a8070', fontSize: '0.9rem' }}>Select or create a note</div>}
                {selectedNote && (
                  <>
                    <div style={{ padding: '0.75rem 1rem', borderBottom: '1px solid #f0ece0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      {isMobile && <button onClick={() => { setSelectedNoteId(null); setNoteEditTitle(''); setNoteEditContent('') }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#8a8070', fontSize: '0.82rem', padding: '0 0.6rem 0 0', flexShrink: 0 }}>← Back</button>}
                      <input value={noteEditTitle} onChange={e => setNoteEditTitle(e.target.value)} onBlur={() => saveNote(selectedNoteCompany, selectedNote.id, noteEditTitle, noteEditContent)} placeholder='Note title...' style={{ border: 'none', outline: 'none', fontSize: isMobile ? '0.9rem' : '1rem', fontWeight: '600', flex: 1, background: 'transparent', minWidth: 0 }} />
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button onClick={() => togglePinNote(selectedNoteCompany, selectedNote.id)} title={selectedNote.pinned ? 'Unpin' : 'Pin'} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.9rem', opacity: selectedNote.pinned ? 1 : 0.4 }}>📌</button>
                        <div style={{ position: 'relative' }}>
                          <button onClick={() => setShowTagMenu(!showTagMenu)} style={{ background: 'none', border: theme === 'dark' ? '1px solid #333' : '1px solid #e0d8cc', borderRadius: '4px', cursor: 'pointer', fontSize: '0.7rem', color: '#3a3530', padding: '0.2rem 0.5rem' }}>@ Notify</button>
                          {showTagMenu && (
                            <div style={{ position: 'absolute', top: '100%', right: 0, background: theme === 'dark' ? '#1e1e1e' : 'white', border: 'none', borderRadius: '12px', boxShadow: '0 2px 12px rgba(0,0,0,0.06)', boxShadow: '0 4px 16px rgba(0,0,0,0.1)', zIndex: 100, minWidth: '220px', marginTop: '4px' }}>
                              <div style={{ padding: '0.5rem 0.75rem', fontSize: '0.68rem', color: '#8a8070', borderBottom: '1px solid #f0ece0', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Notify user</div>
                              {userList.length === 0 && <div style={{ padding: '0.75rem', fontSize: '0.78rem', color: '#8a8070' }}>No users found — click Refresh in Settings</div>}
                              {userList.filter(u => u.email && u.id !== currentUser?.id).map((u, idx) => (
                                <div key={idx} onClick={async () => {
                                  setShowTagMenu(false)
                                  setNotifySending(true)
                                  setNotifySuccess(null)
                                  const res = await fetch('/api/notify', {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({
                                      toEmail: u.email,
                                      toName: u.name,
                                      fromName: currentUser?.name || 'A team member',
                                      noteTitle: noteEditTitle || selectedNote.title,
                                      noteContent: noteEditContent || selectedNote.content,
                                      company: selectedNoteCompany,
                                    })
                                  })
                                  const d = await res.json()
                                  setNotifySending(false)
                                  setNotifySuccess(d.success ? u.name : 'Failed')
                                  setTimeout(() => setNotifySuccess(null), 3000)
                                }} style={{ padding: '0.6rem 0.75rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.82rem' }}
                                  onMouseEnter={e => e.currentTarget.style.background = '#f5f1ea'}
                                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                                  <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: '#0f0e0d', color: '#c9a84c', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.65rem', fontWeight: '600', flexShrink: 0 }}>{u.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}</div>
                                  <div>
                                    <div style={{ fontWeight: '500' }}>{u.name}</div>
                                    <div style={{ fontSize: '0.68rem', color: '#8a8070' }}>{u.email}</div>
                                  </div>
                                </div>
                              ))}
                              {userList.filter(u => u.email && u.id !== currentUser?.id).length === 0 && userList.length > 0 && <div style={{ padding: '0.75rem', fontSize: '0.78rem', color: '#8a8070' }}>No other users have emails</div>}
                            </div>
                          )}
                        </div>
                        {notifySending && <span style={{ fontSize: '0.7rem', color: '#8a8070' }}>Sending...</span>}
                        {notifySuccess && <span style={{ fontSize: '0.7rem', color: notifySuccess === 'Failed' ? '#b85c38' : '#4a6741', fontWeight: '500' }}>{notifySuccess === 'Failed' ? 'Failed to send' : 'Notified ' + notifySuccess}</span>}
                        <button onClick={() => saveNote(selectedNoteCompany, selectedNote.id, noteEditTitle, noteEditContent)} style={{ background: 'none', border: theme === 'dark' ? '1px solid #333' : '1px solid #e0d8cc', borderRadius: '4px', cursor: 'pointer', fontSize: '0.7rem', color: '#4a6741', padding: '0.2rem 0.5rem' }}>Save</button>
                        <button onClick={() => deleteNote(selectedNoteCompany, selectedNote.id)} style={{ background: 'none', border: '1px solid #fde8e8', borderRadius: '4px', cursor: 'pointer', fontSize: '0.7rem', color: '#b85c38', padding: '0.2rem 0.5rem' }}>Delete</button>
                      </div>
                    </div>
                    <div style={{ padding: '0.5rem 1rem', fontSize: '0.68rem', color: '#8a8070', borderBottom: '1px solid #f5f1ea' }}>{selectedNote.date} · {selectedNoteCompany}</div>
                    <div style={{ padding: '0.35rem 0.75rem', borderBottom: '1px solid ' + (theme === 'dark' ? '#2a2825' : '#f0ece0'), display: 'flex', gap: '0.35rem', alignItems: 'center', background: theme === 'dark' ? '#161616' : '#faf8f4' }}>
                      <button onClick={() => { const ta = document.getElementById('note-editor'); if (!ta) return; const s = ta.selectionStart; const t = noteEditContent; const ls = t.lastIndexOf('\n', s - 1) + 1; const newT = t.substring(0, ls) + '• ' + t.substring(ls); setNoteEditContent(newT); setTimeout(() => { ta.focus(); ta.selectionStart = ta.selectionEnd = ls + 2 }, 0) }} title="Bullet" style={{ background: 'none', border: '1px solid ' + (theme === 'dark' ? '#333' : '#e0d8cc'), borderRadius: '6px', padding: '0.3rem 0.45rem', cursor: 'pointer', lineHeight: 1 }}>
                        <svg width="14" height="14" viewBox="0 0 16 16" fill="none"><circle cx="3" cy="4" r="1.5" fill={theme === 'dark' ? '#d4cfc6' : '#3a3530'}/><rect x="6" y="3" width="9" height="2" rx="1" fill={theme === 'dark' ? '#d4cfc6' : '#3a3530'}/><circle cx="3" cy="8" r="1.5" fill={theme === 'dark' ? '#d4cfc6' : '#3a3530'}/><rect x="6" y="7" width="9" height="2" rx="1" fill={theme === 'dark' ? '#d4cfc6' : '#3a3530'}/><circle cx="3" cy="12" r="1.5" fill={theme === 'dark' ? '#d4cfc6' : '#3a3530'}/><rect x="6" y="11" width="9" height="2" rx="1" fill={theme === 'dark' ? '#d4cfc6' : '#3a3530'}/></svg>
                      </button>
                      <button onClick={() => { const ta = document.getElementById('note-editor'); if (!ta) return; const s = ta.selectionStart; const t = noteEditContent; const ls = t.lastIndexOf('\n', s - 1) + 1; const line = t.substring(ls, t.indexOf('\n', ls) === -1 ? t.length : t.indexOf('\n', ls)); const hasCheck = line.startsWith('☐ ') || line.startsWith('☑ '); let newT; if (hasCheck) { newT = t.substring(0, ls) + (line.startsWith('☐ ') ? '☑ ' : '☐ ') + line.substring(2) + t.substring(ls + line.length) } else { newT = t.substring(0, ls) + '☐ ' + t.substring(ls) } setNoteEditContent(newT); setTimeout(() => { ta.focus(); ta.selectionStart = ta.selectionEnd = ls + 2 }, 0) }} title="Checkbox" style={{ background: 'none', border: '1px solid ' + (theme === 'dark' ? '#333' : '#e0d8cc'), borderRadius: '6px', padding: '0.3rem 0.45rem', cursor: 'pointer', lineHeight: 1 }}>
                        <svg width="14" height="14" viewBox="0 0 16 16" fill="none"><rect x="1" y="1" width="14" height="14" rx="2" stroke={theme === 'dark' ? '#d4cfc6' : '#3a3530'} strokeWidth="1.5" fill="none"/><path d="M4 8L7 11L12 5" stroke={theme === 'dark' ? '#d4cfc6' : '#3a3530'} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                      </button>
                      <button onClick={() => { const ta = document.getElementById('note-editor'); if (!ta) return; const s = ta.selectionStart; const t = noteEditContent; const ls = t.lastIndexOf('\n', s - 1) + 1; const newT = t.substring(0, ls) + '——————————\n' + t.substring(ls); setNoteEditContent(newT); setTimeout(() => { ta.focus(); ta.selectionStart = ta.selectionEnd = ls + 11 }, 0) }} title="Divider" style={{ background: 'none', border: '1px solid ' + (theme === 'dark' ? '#333' : '#e0d8cc'), borderRadius: '6px', padding: '0.3rem 0.45rem', cursor: 'pointer', fontSize: '0.72rem', color: theme === 'dark' ? '#d4cfc6' : '#8a8070', lineHeight: 1 }}>—</button>
                    </div>
                    <textarea id="note-editor" value={noteEditContent} onChange={e => !isGuest && setNoteEditContent(e.target.value)} readOnly={isGuest} onBlur={() => saveNote(selectedNoteCompany, selectedNote.id, noteEditTitle, noteEditContent)} placeholder='Start writing...' style={{ flex: 1, padding: '1rem', border: 'none', outline: 'none', fontSize: '0.88rem', lineHeight: '1.6', resize: 'none', color: theme === 'dark' ? '#d4cfc6' : '#3a3530', background: 'transparent', fontFamily: 'inherit', minHeight: '120px' }} />
                    <div style={{ borderTop: '1px solid #f0ece0', padding: '0.75rem 1rem', background: '#fefcf8' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                        <div style={{ fontSize: '0.7rem', color: '#8a8070', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Attachments ({(selectedNote.attachments || []).length})</div>
                        <label style={{ fontSize: '0.72rem', padding: '0.2rem 0.6rem', borderRadius: '4px', border: '1px solid #e0d8cc', background: theme === 'dark' ? '#1e1e1e' : 'white', cursor: 'pointer', color: '#3a3530' }}>
                          {uploadingFile ? 'Uploading...' : '+ Attach File'}
                          <input type="file" style={{ display: 'none' }} onChange={e => { if (e.target.files[0]) uploadFile(selectedNoteCompany, selectedNote.id, e.target.files[0]); e.target.value = '' }} />
                        </label>
                      </div>
                      {(selectedNote.attachments || []).length > 0 && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', marginBottom: '0.75rem' }}>
                          {(selectedNote.attachments || []).map((att, i) => {
                            const isImage = att.type?.startsWith('image/')
                            const isPDF = att.type === 'application/pdf'
                            const icon = isImage ? '🖼️' : isPDF ? '📄' : '📎'
                            const sizeKB = att.size ? (att.size / 1024).toFixed(0) + ' KB' : ''
                            return (
                              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.4rem 0.6rem', background: theme === 'dark' ? '#1e1e1e' : 'white', border: theme === 'dark' ? '1px solid #333' : '1px solid #e0d8cc', borderRadius: '4px' }}>
                                <span style={{ fontSize: '0.85rem' }}>{icon}</span>
                                <a href={att.url} target="_blank" rel="noopener noreferrer" style={{ flex: 1, fontSize: '0.78rem', color: '#3d5a6e', textDecoration: 'none', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{att.name}</a>
                                <span style={{ fontSize: '0.65rem', color: '#8a8070', flexShrink: 0 }}>{sizeKB}</span>
                                <button onClick={() => removeAttachment(selectedNoteCompany, selectedNote.id, att.url)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#ccc', fontSize: '0.7rem', padding: 0, flexShrink: 0 }}>✕</button>
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>
                    <div style={{ borderTop: '1px solid #f0ece0', padding: '0.75rem 1rem', background: '#fefcf8' }}>
                      <div style={{ fontSize: '0.7rem', color: '#8a8070', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.75rem' }}>Comments ({(selectedNote.comments || []).length})</div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', marginBottom: '0.75rem', maxHeight: '180px', overflowY: 'auto' }}>
                        {(selectedNote.comments || []).length === 0 && <div style={{ fontSize: '0.78rem', color: '#ccc', fontStyle: 'italic' }}>No comments yet</div>}
                        {(selectedNote.comments || []).map(c => (
                          <div key={c.id} style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', border: 'none', borderRadius: '12px', boxShadow: '0 2px 12px rgba(0,0,0,0.06)', padding: '0.5rem 0.75rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.2rem' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                <div style={{ width: '20px', height: '20px', borderRadius: '50%', background: '#0f0e0d', color: '#c9a84c', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.55rem', fontWeight: '600' }}>{c.author.slice(0,2).toUpperCase()}</div>
                                <span style={{ fontSize: '0.75rem', fontWeight: '600', color: theme === 'dark' ? '#e8e2d9' : '#0f0e0d' }}>{c.author}</span>
                                <span style={{ fontSize: '0.65rem', color: '#8a8070' }}>{c.date}</span>
                              </div>
                              <button onClick={() => deleteComment(selectedNoteCompany, selectedNote.id, c.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#ccc', fontSize: '0.7rem', padding: 0 }}>x</button>
                            </div>
                            <div style={{ fontSize: '0.82rem', color: theme === 'dark' ? '#d4cfc6' : '#3a3530', lineHeight: '1.5' }}>{c.text}</div>
                          </div>
                        ))}
                      </div>
                      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-end', paddingBottom: isMobile ? '4rem' : 0 }}>
                        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                          {!currentUser && <input value={commenterName} onChange={e => setCommenterName(e.target.value)} placeholder='Your name...' style={{ border: theme === 'dark' ? '1px solid #333' : '1px solid #e0d8cc', borderRadius: '4px', padding: '0.3rem 0.5rem', fontSize: '0.72rem', outline: 'none', color: '#3a3530' }} />}
                          <textarea value={projectCommentText} onChange={e => setProjectCommentText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); addComment(selectedNoteCompany, selectedNote.id) } }} placeholder='Add a comment... (Enter to send)' style={{ border: theme === 'dark' ? '1px solid #333' : '1px solid #e0d8cc', borderRadius: '4px', padding: '0.4rem 0.5rem', fontSize: '0.82rem', outline: 'none', resize: 'none', minHeight: '50px', color: '#3a3530', fontFamily: 'inherit' }} />
                        </div>
                        <button onClick={() => addComment(selectedNoteCompany, selectedNote.id)} disabled={!projectCommentText.trim()} style={{ padding: '0.5rem 0.75rem', borderRadius: '8px', border: 'none', background: '#0f0e0d', color: 'white', cursor: 'pointer', transition: 'transform 0.15s, opacity 0.15s', fontSize: '0.78rem', fontWeight: '500', opacity: !projectCommentText.trim() ? 0.4 : 1, alignSelf: 'flex-end' }}>Send</button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </>
        )}

        {!drilldown && page === 'calendar' && (() => {
          const year = calendarDate.getFullYear()
          const month = calendarDate.getMonth()
          const monthName = calendarDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
          const firstDay = new Date(year, month, 1).getDay()
          const daysInMonth = new Date(year, month + 1, 0).getDate()
          const today = new Date()

          // Gather all events from tasks and projects
          const events = {}
          const addEvent = (dateStr, label, color, id) => {
            if (!dateStr) return
            const d = dateStr.split('T')[0]
            if (!events[d]) events[d] = []
            events[d].push({ label, color, id })
          }

          // Calendar events
          calendarEvents.forEach(e => {
            if (e.date) addEvent(e.date, e.title, '#7a5c3e', e.id)
          })

          // Lightweight tasks
          lightTasks.forEach(t => {
            if (t.dueDate) addEvent(t.dueDate, t.name, '#3d5a6e')
          })

          // Google Sheets projects
          tasks.forEach(t => {
            if (t.dueDate) {
              // Convert MM/DD/YYYY to YYYY-MM-DD if needed
              let d = t.dueDate
              if (d.includes('/')) {
                const parts = d.split('/')
                if (parts.length === 3) d = parts[2] + '-' + parts[0].padStart(2,'0') + '-' + parts[1].padStart(2,'0')
              }
              addEvent(d, t.name, '#4a6741')
            }
          })

          const selectedDateStr = calendarSelected ? calendarSelected.toISOString().split('T')[0] : null
          const selectedEvents = selectedDateStr ? (events[selectedDateStr] || []) : []

          const cells = []
          for (let i = 0; i < firstDay; i++) cells.push(null)
          for (let d = 1; d <= daysInMonth; d++) cells.push(d)

          return (
            <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                <h1 style={{ fontSize: isMobile ? '1.4rem' : '1.8rem', margin: 0, color: theme === 'dark' ? '#e8e2d9' : undefined }}>Calendar</h1>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <button onClick={() => setCalendarDate(new Date(year, month - 1, 1))} style={{ padding: '0.35rem 0.75rem', borderRadius: '8px', border: '1px solid #ede8df', background: theme === 'dark' ? '#1e1e1e' : 'white', cursor: 'pointer', fontSize: '0.9rem' }}>‹</button>
                  <span style={{ fontSize: '0.95rem', fontWeight: '600', minWidth: isMobile ? '110px' : '140px', textAlign: 'center' }}>{monthName}</span>
                  <button onClick={() => setCalendarDate(new Date(year, month + 1, 1))} style={{ padding: '0.35rem 0.75rem', borderRadius: '8px', border: '1px solid #ede8df', background: theme === 'dark' ? '#1e1e1e' : 'white', cursor: 'pointer', fontSize: '0.9rem' }}>›</button>
                  <button onClick={() => setCalendarDate(new Date())} style={{ padding: '0.35rem 0.75rem', borderRadius: '8px', border: '1px solid #ede8df', background: theme === 'dark' ? '#1e1e1e' : 'white', cursor: 'pointer', fontSize: '0.78rem', color: '#8a8070' }}>Today</button>
                  {!isGuest && <button onClick={() => { setCalendarForm({ title: '', date: calendarSelected ? calendarSelected.toISOString().split('T')[0] : '', time: '', company: '', notes: '', assignedTo: '' }); setShowCalendarModal(true) }} style={{ padding: '0.35rem 0.75rem', borderRadius: '8px', border: 'none', background: '#0f0e0d', color: 'white', cursor: 'pointer', fontSize: '0.82rem', fontWeight: '500' }}>{isMobile ? '+' : '+ Event'}</button>}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 280px', gap: '1.25rem', flex: 1 }}>
                <div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', marginBottom: '0.5rem' }}>
                    {['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d => (
                      <div key={d} style={{ textAlign: 'center', fontSize: '0.7rem', fontWeight: '600', color: '#8a8070', padding: '0.4rem 0', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{d}</div>
                    ))}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '3px' }}>
                    {cells.map((day, i) => {
                      if (!day) return <div key={'empty-' + i} />
                      const dateStr = year + '-' + String(month + 1).padStart(2, '0') + '-' + String(day).padStart(2, '0')
                      const dayEvents = events[dateStr] || []
                      const isToday = today.getDate() === day && today.getMonth() === month && today.getFullYear() === year
                      const isSelected = calendarSelected && calendarSelected.getDate() === day && calendarSelected.getMonth() === month && calendarSelected.getFullYear() === year
                      return (
                        <div key={day} onClick={() => setCalendarSelected(new Date(year, month, day))} style={{ height: isMobile ? '70px' : '110px', overflow: 'hidden', padding: '0.4rem', borderRadius: '10px', background: isSelected ? '#0f0e0d' : isToday ? '#fef9f0' : 'white', border: isToday ? '1.5px solid #c9a84c' : '1px solid #f0ece4', cursor: 'pointer', transition: 'all 0.15s' }}>
                          <div style={{ fontSize: '0.8rem', fontWeight: isToday ? '700' : '500', color: isSelected ? '#c9a84c' : isToday ? '#c9a84c' : '#3a3530', marginBottom: '0.25rem' }}>{day}</div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                            {dayEvents.slice(0, 3).map((ev, j) => (
                              <div key={j} title={ev.label} style={{ fontSize: '0.6rem', background: ev.color, color: 'white', borderRadius: '3px', padding: '1px 4px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%', cursor: 'default' }}>{ev.label}</div>
                            ))}
                            {dayEvents.length > 3 && <div style={{ fontSize: '0.58rem', color: '#8a8070' }}>+{dayEvents.length - 3} more</div>}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                <div style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', borderRadius: '14px', boxShadow: '0 2px 16px rgba(0,0,0,0.07)', padding: '1.25rem', alignSelf: 'start' }}>
                  {!calendarSelected ? (
                    <div style={{ textAlign: 'center', color: '#8a8070', fontSize: '0.85rem', padding: '2rem 0' }}>Click a day to see events</div>
                  ) : (
                    <>
                      <div style={{ fontWeight: '600', fontSize: '0.95rem', marginBottom: '1rem', color: theme === 'dark' ? '#e8e2d9' : '#0f0e0d' }}>{calendarSelected.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</div>
                      {selectedEvents.length === 0 ? (
                        <div style={{ color: '#8a8070', fontSize: '0.82rem' }}>No events this day</div>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                          {selectedEvents.map((ev, i) => (
                            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.5rem 0.75rem', borderRadius: '8px', background: theme === 'dark' ? '#2a2825' : '#f4f0e8' }}>
                              <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: ev.color, flexShrink: 0 }} />
                              <div style={{ fontSize: '0.82rem', color: theme === 'dark' ? '#d4cfc6' : '#3a3530', flex: 1 }}>{ev.label}</div>
                              {ev.id && <button onClick={async () => {
                                await fetch('/api/calendar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'delete', id: ev.id }) })
                                setCalendarEvents(prev => prev.filter(e => e.id !== ev.id))
                              }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#b85c38', fontSize: '0.75rem', padding: '0 0.2rem', flexShrink: 0 }}>✕</button>}
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          )
        })()}

        {commentPanel && activeCommentProject && (
          <div style={{ position: 'fixed', top: 0, right: 0, bottom: 0, width: isMobile ? '100%' : '420px', background: theme === 'dark' ? '#1e1e1e' : 'white', boxShadow: '-4px 0 24px rgba(0,0,0,0.12)', zIndex: 300, display: 'flex', flexDirection: 'column' }}>
            {/* Header */}
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: theme === 'dark' ? '1px solid #333' : '1px solid #e8e2d9', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', background: '#0f0e0d', color: '#f5f1ea' }}>
              <div>
                <div style={{ fontSize: '0.65rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: '#8a8070', marginBottom: '0.25rem' }}>{activeCommentProject.company}</div>
                <div style={{ fontWeight: '600', fontSize: '0.95rem' }}>{activeCommentProject.name}</div>
              </div>
              <button onClick={() => { setCommentPanel(false); setActiveCommentProject(null); setComments([]) }} style={{ background: 'none', border: 'none', color: '#8a8070', cursor: 'pointer', fontSize: '1.2rem', lineHeight: 1 }}>✕</button>
            </div>
            {/* Comments list */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {comments.length === 0 && (
                <div style={{ textAlign: 'center', color: '#a09880', fontSize: '0.82rem', marginTop: '2rem' }}>No comments yet — start the discussion!</div>
              )}
              {comments.map((c, i) => {
                const isMe = c.authorId === currentUser?.id
                const initials = c.author.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
                const time = new Date(c.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
                return (
                  <div key={c.id} style={{ display: 'flex', gap: '0.65rem', alignItems: 'flex-start' }}>
                    <div style={{ width: '30px', height: '30px', borderRadius: '50%', background: '#0f0e0d', color: '#c9a84c', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.65rem', fontWeight: '600', flexShrink: 0 }}>{initials}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.25rem' }}>
                        <span style={{ fontSize: '0.78rem', fontWeight: '600', color: theme === 'dark' ? '#e8e2d9' : '#1a1814' }}>{c.author}</span>
                        <span style={{ fontSize: '0.65rem', color: '#a09880' }}>{time}</span>
                      </div>
                      <div style={{ fontSize: '0.82rem', color: theme === 'dark' ? '#d4cfc6' : '#3a3530', lineHeight: 1.5, background: '#f9f7f4', borderRadius: '8px', padding: '0.5rem 0.75rem', wordBreak: 'break-word' }}>{renderCommentText(c.text)}</div>
                      {/* Reactions */}
                      <div style={{ display: 'flex', gap: '0.35rem', marginTop: '0.35rem', flexWrap: 'wrap', alignItems: 'center' }}>
                        {Object.entries(c.reactions || {}).map(([emoji, users]) => (
                          <button key={emoji} onClick={() => reactToComment(c.id, emoji)} style={{ padding: '0.15rem 0.4rem', borderRadius: '20px', border: '1px solid #e8e2d9', background: users.includes(currentUser?.id) ? '#f0ece0' : 'white', fontSize: '0.75rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                            {emoji} <span style={{ fontSize: '0.65rem', color: '#8a8070' }}>{users.length}</span>
                          </button>
                        ))}
                        <div style={{ position: 'relative' }}>
                          <button onClick={() => setShowEmojiFor(showEmojiFor === c.id ? null : c.id)} style={{ padding: '0.15rem 0.4rem', borderRadius: '20px', border: '1px solid #e8e2d9', background: theme === 'dark' ? '#1e1e1e' : 'white', fontSize: '0.75rem', cursor: 'pointer', color: '#8a8070' }}>+😊</button>
                          {showEmojiFor === c.id && (
                            <div style={{ position: 'absolute', bottom: '100%', left: 0, background: theme === 'dark' ? '#1e1e1e' : 'white', borderRadius: '8px', boxShadow: '0 4px 16px rgba(0,0,0,0.12)', padding: '0.5rem', display: 'flex', gap: '0.35rem', zIndex: 10, flexWrap: 'wrap', width: '160px' }}>
                              {['👍','👎','✅','❌','🔥','⚠️','💡','🎉'].map(e => (
                                <button key={e} onClick={() => reactToComment(c.id, e)} style={{ background: 'none', border: 'none', fontSize: '1.1rem', cursor: 'pointer', padding: '0.1rem' }}>{e}</button>
                              ))}
                            </div>
                          )}
                        </div>
                        {isMe && <button onClick={() => deleteProjectComment(c.id)} style={{ marginLeft: 'auto', background: 'none', border: 'none', cursor: 'pointer', color: '#b85c38', fontSize: '0.68rem', padding: '0.1rem 0.3rem' }}>delete</button>}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
            {/* Attachments */}
            <div style={{ padding: '0.75rem 1.25rem', borderTop: theme === 'dark' ? '1px solid #333' : '1px solid #e8e2d9' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <span style={{ fontSize: '0.7rem', color: '#8a8070', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Attachments ({projectAttachments.length})</span>
                <label style={{ cursor: 'pointer' }}>
                  <input type="file" style={{ display: 'none' }} onChange={e => { if (e.target.files[0]) { const projId = activeCommentProject.rowIndex || (activeCommentProject.companyKey + '-' + activeCommentProject.name.replace(/\s+/g, '-')); uploadProjectFile(projId, e.target.files[0]); e.target.value = '' } }} />
                  <span style={{ fontSize: '0.75rem', color: '#c9a84c', fontWeight: '500' }}>{uploadingProjectFile ? 'Uploading...' : '+ Add file'}</span>
                </label>
              </div>
              {projectAttachments.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', maxHeight: '120px', overflowY: 'auto' }}>
                  {projectAttachments.map((att, i) => {
                    const isImage = att.type && att.type.startsWith('image/')
                    const sizeStr = att.size ? (att.size > 1048576 ? (att.size / 1048576).toFixed(1) + ' MB' : (att.size / 1024).toFixed(0) + ' KB') : ''
                    return (
                      <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.35rem 0.5rem', borderRadius: '6px', background: theme === 'dark' ? '#2a2825' : '#f4f0e8', fontSize: '0.78rem' }}>
                        <span style={{ fontSize: '0.9rem' }}>{isImage ? '\u{1F5BC}' : '\u{1F4CE}'}</span>
                        <a href={att.url} target="_blank" rel="noopener noreferrer" style={{ flex: 1, color: theme === 'dark' ? '#c9a84c' : '#3d5a6e', textDecoration: 'none', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{att.name}</a>
                        <span style={{ fontSize: '0.65rem', color: '#8a8070', flexShrink: 0 }}>{sizeStr}</span>
                        <span style={{ fontSize: '0.65rem', color: '#8a8070', flexShrink: 0 }}>{att.uploadedAt}</span>
                        <button onClick={() => { const projId = activeCommentProject.rowIndex || (activeCommentProject.companyKey + '-' + activeCommentProject.name.replace(/\s+/g, '-')); removeProjectAttachment(projId, att.url) }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#b85c38', fontSize: '0.75rem', padding: '0 0.2rem', flexShrink: 0 }}>\u2715</button>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
            {/* Input */}
            <div style={{ padding: '1rem 1.25rem', borderTop: '1px solid #e8e2d9', background: theme === 'dark' ? '#121212' : '#faf8f4', position: 'relative' }}>
              {showMentionDropdown && (() => {
                const filtered = userList.filter(u => u.id !== currentUser?.id && u.name.toLowerCase().includes(mentionQuery.toLowerCase()))
                return filtered.length > 0 ? (
                  <div style={{ position: 'absolute', bottom: '100%', left: '1.25rem', right: '1.25rem', background: theme === 'dark' ? '#2a2825' : 'white', borderRadius: '10px', boxShadow: '0 -4px 20px rgba(0,0,0,0.15)', border: theme === 'dark' ? '1px solid #444' : '1px solid #e0d8cc', maxHeight: '180px', overflowY: 'auto', zIndex: 10 }}>
                    <div style={{ padding: '0.4rem 0.75rem', fontSize: '0.65rem', color: '#8a8070', textTransform: 'uppercase', letterSpacing: '0.06em', borderBottom: theme === 'dark' ? '1px solid #333' : '1px solid #f0ece4' }}>Mention a team member</div>
                    {filtered.map((u, idx) => (
                      <div key={u.id} onClick={() => {
                        const before = projectCommentText.slice(0, mentionStartPos)
                        const after = projectCommentText.slice(mentionStartPos + mentionQuery.length + 1)
                        setProjectCommentText(before + '@' + u.name + ' ' + after)
                        setShowMentionDropdown(false)
                        setMentionQuery('')
                        setMentionStartPos(null)
                      }} style={{ padding: '0.5rem 0.75rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.6rem', background: idx === mentionIndex ? (theme === 'dark' ? '#3a3530' : '#f4f0e8') : 'transparent', transition: 'background 0.1s' }}
                      onMouseEnter={() => setMentionIndex(idx)}>
                        <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: '#0f0e0d', color: '#c9a84c', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.6rem', fontWeight: '600', flexShrink: 0 }}>{u.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)}</div>
                        <div>
                          <div style={{ fontSize: '0.82rem', fontWeight: '500', color: theme === 'dark' ? '#e8e2d9' : '#1a1814' }}>{u.name}</div>
                          {u.email && <div style={{ fontSize: '0.68rem', color: '#8a8070' }}>{u.email}</div>}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null
              })()}
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-end' }}>
                <textarea
                  value={projectCommentText}
                  onChange={e => {
                    const val = e.target.value
                    setProjectCommentText(val)
                    const pos = e.target.selectionStart
                    const textBefore = val.slice(0, pos)
                    const atIdx = textBefore.lastIndexOf('@')
                    if (atIdx !== -1 && (atIdx === 0 || textBefore[atIdx - 1] === ' ' || textBefore[atIdx - 1] === '\n')) {
                      const query = textBefore.slice(atIdx + 1)
                      if (!query.includes('\n') && query.length <= 30) {
                        setMentionQuery(query)
                        setMentionStartPos(atIdx)
                        setShowMentionDropdown(true)
                        setMentionIndex(0)
                        return
                      }
                    }
                    setShowMentionDropdown(false)
                  }}
                  onKeyDown={e => {
                    if (showMentionDropdown) {
                      const filtered = userList.filter(u => u.id !== currentUser?.id && u.name.toLowerCase().includes(mentionQuery.toLowerCase()))
                      if (e.key === 'ArrowDown') { e.preventDefault(); setMentionIndex(i => Math.min(i + 1, filtered.length - 1)) }
                      else if (e.key === 'ArrowUp') { e.preventDefault(); setMentionIndex(i => Math.max(i - 1, 0)) }
                      else if (e.key === 'Enter' && filtered.length > 0) {
                        e.preventDefault()
                        const u = filtered[mentionIndex]
                        const before = projectCommentText.slice(0, mentionStartPos)
                        const after = projectCommentText.slice(mentionStartPos + mentionQuery.length + 1)
                        setProjectCommentText(before + '@' + u.name + ' ' + after)
                        setShowMentionDropdown(false)
                        setMentionQuery('')
                        setMentionStartPos(null)
                      }
                      else if (e.key === 'Escape') { e.preventDefault(); setShowMentionDropdown(false) }
                    } else if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      addProjectComment()
                    }
                  }}
                  placeholder="Write a comment... (@ to mention, Enter to send)"
                  style={{ flex: 1, padding: '0.6rem 0.75rem', borderRadius: '8px', border: '1px solid #e0d8cc', fontSize: '0.82rem', resize: 'none', height: '70px', fontFamily: 'inherit', color: '#1a1814', background: theme === 'dark' ? '#1e1e1e' : 'white' }}
                />
                <button onClick={addProjectComment} disabled={!projectCommentText.trim()} style={{ padding: '0.6rem 1rem', borderRadius: '8px', border: 'none', background: '#0f0e0d', color: 'white', cursor: projectCommentText.trim() ? 'pointer' : 'not-allowed', fontSize: '0.82rem', fontWeight: '500', opacity: projectCommentText.trim() ? 1 : 0.5, flexShrink: 0 }}>Send</button>
              </div>
            </div>
          </div>
        )}

        {showCalendarModal && (
          <div style={{ position: 'fixed', inset: 0, background: theme === 'dark' ? 'rgba(0,0,0,0.7)' : 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
            <div style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', borderRadius: '14px', padding: '1.5rem', width: '440px', maxWidth: '100%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                <h2 style={{ margin: 0, fontSize: '1.1rem' }}>New Event</h2>
                <button onClick={() => setShowCalendarModal(false)} style={{ background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer', color: '#8a8070' }}>✕</button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <div>
                  <label style={labelStyle}>Title *</label>
                  <input value={calendarForm.title} onChange={e => setCalendarForm(f => ({ ...f, title: e.target.value }))} placeholder="Event title" style={inputStyle} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div>
                    <label style={labelStyle}>Date *</label>
                    <input type="date" value={calendarForm.date} onChange={e => setCalendarForm(f => ({ ...f, date: e.target.value }))} style={inputStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>Time</label>
                    <input type="time" value={calendarForm.time} onChange={e => setCalendarForm(f => ({ ...f, time: e.target.value }))} style={inputStyle} />
                  </div>
                </div>
                <div>
                  <label style={labelStyle}>Company</label>
                  <select value={calendarForm.company} onChange={e => setCalendarForm(f => ({ ...f, company: e.target.value }))} style={inputStyle}>
                    <option value="">All Companies</option>
                    <option value="Nectera Holdings">Nectera Holdings</option>
                    <option value="Xtract Environmental Services">Xtract Environmental Services</option>
                    <option value="Bug Control Specialist">Bug Control Specialist</option>
                    <option value="Lush Green Landscapes">Lush Green Landscapes</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Assigned To</label>
                  <div style={{ position: 'relative' }}>
                    <input value={calendarForm.assignedTo} onChange={e => setCalendarForm(f => ({ ...f, assignedTo: e.target.value }))} onFocus={e => e.target.setAttribute('data-open', 'true')} onBlur={e => setTimeout(() => e.target.removeAttribute('data-open'), 150)} placeholder="Name" style={inputStyle} autoComplete="off" />
                    {calendarForm.assignedTo && userList.filter(u => u.name.toLowerCase().includes(calendarForm.assignedTo.toLowerCase()) && u.name.toLowerCase() !== calendarForm.assignedTo.toLowerCase()).length > 0 && (
                      <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: theme === 'dark' ? '#2a2825' : 'white', borderRadius: '8px', boxShadow: '0 4px 16px rgba(0,0,0,0.15)', border: theme === 'dark' ? '1px solid #444' : '1px solid #e0d8cc', zIndex: 20, maxHeight: '150px', overflowY: 'auto' }}>
                        {userList.filter(u => u.name.toLowerCase().includes(calendarForm.assignedTo.toLowerCase()) && u.name.toLowerCase() !== calendarForm.assignedTo.toLowerCase()).map(u => (
                          <div key={u.id} onMouseDown={e => { e.preventDefault(); setCalendarForm(f => ({ ...f, assignedTo: u.name })) }} style={{ padding: '0.5rem 0.75rem', cursor: 'pointer', fontSize: '0.82rem', color: theme === 'dark' ? '#e8e2d9' : '#1a1814', borderBottom: theme === 'dark' ? '1px solid #333' : '1px solid #f0ece4' }}>{u.name}</div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <div>
                  <label style={labelStyle}>Notes</label>
                  <textarea value={calendarForm.notes} onChange={e => setCalendarForm(f => ({ ...f, notes: e.target.value }))} placeholder="Optional notes" style={{ ...inputStyle, height: '70px', resize: 'vertical' }} />
                </div>
                <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                  <button onClick={() => setShowCalendarModal(false)} style={{ padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid #e0d8cc', background: theme === 'dark' ? '#1e1e1e' : 'white', cursor: 'pointer', fontSize: '0.85rem' }}>Cancel</button>
                  <button onClick={async () => {
                    if (!calendarForm.title || !calendarForm.date) return
                    const res = await fetch('/api/calendar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'create', ...calendarForm, createdBy: currentUser?.name || '' }) })
                    const saved = await res.json()
                    if (saved.event) setCalendarEvents(prev => [...prev, saved.event])
                    setShowCalendarModal(false)
                  }} style={{ padding: '0.5rem 1rem', borderRadius: '8px', border: 'none', background: '#0f0e0d', color: 'white', cursor: 'pointer', fontSize: '0.85rem', fontWeight: '500' }}>Save Event</button>
                </div>
              </div>
            </div>
          </div>
        )}

        {!drilldown && page === 'messages' && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h1 style={{ fontSize: isMobile ? '1.4rem' : '1.8rem', margin: 0, color: theme === 'dark' ? '#e8e2d9' : undefined }}>Messages</h1>
              {!isGuest && <button onClick={() => setShowNewConvo(true)} style={{ padding: '0.5rem 1.25rem', borderRadius: '8px', border: 'none', background: '#0f0e0d', color: 'white', cursor: 'pointer', transition: 'transform 0.15s, opacity 0.15s', fontSize: '0.85rem', fontWeight: '500' }}>+ New</button>}
            </div>

            {showNewConvo && (
              <div style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', border: 'none', borderRadius: '14px', boxShadow: '0 2px 16px rgba(0,0,0,0.07)', padding: '1.25rem', marginBottom: '1rem' }}>
                <h3 style={{ margin: '0 0 1rem 0', fontSize: '0.95rem' }}>New Conversation</h3>
                <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem' }}>
                  <button onClick={() => setNewConvoType('dm')} style={{ padding: '0.3rem 0.75rem', borderRadius: '20px', border: theme === 'dark' ? '1px solid #333' : '1px solid #e0d8cc', background: newConvoType === 'dm' ? '#0f0e0d' : 'white', color: newConvoType === 'dm' ? 'white' : '#3a3530', cursor: 'pointer', fontSize: '0.8rem' }}>Direct Message</button>
                  <button onClick={() => setNewConvoType('group')} style={{ padding: '0.3rem 0.75rem', borderRadius: '20px', border: theme === 'dark' ? '1px solid #333' : '1px solid #e0d8cc', background: newConvoType === 'group' ? '#0f0e0d' : 'white', color: newConvoType === 'group' ? 'white' : '#3a3530', cursor: 'pointer', fontSize: '0.8rem' }}>Group</button>
                </div>
                {newConvoType === 'group' && (
                  <input value={newConvoName} onChange={e => setNewConvoName(e.target.value)} placeholder="Group name..." style={{ width: '100%', padding: '0.5rem 0.75rem', borderRadius: '4px', border: theme === 'dark' ? '1px solid #333' : '1px solid #e0d8cc', fontSize: '0.85rem', marginBottom: '0.75rem', boxSizing: 'border-box', outline: 'none' }} />
                )}
                <div style={{ marginBottom: '0.75rem' }}>
                  <p style={{ fontSize: '0.75rem', color: '#8a8070', margin: '0 0 0.4rem 0' }}>Select members:</p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                    {userList.filter(u => u.id !== currentUser?.id).map(u => (
                      <button key={u.id} onClick={() => setNewConvoMembers(m => m.includes(u.id) ? m.filter(x => x !== u.id) : [...m, u.id])} style={{ padding: '0.25rem 0.6rem', borderRadius: '20px', border: theme === 'dark' ? '1px solid #333' : '1px solid #e0d8cc', background: newConvoMembers.includes(u.id) ? '#0f0e0d' : 'white', color: newConvoMembers.includes(u.id) ? 'white' : '#3a3530', cursor: 'pointer', fontSize: '0.78rem' }}>{u.name}</button>
                    ))}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button onClick={createConversation} disabled={newConvoMembers.length === 0} style={{ padding: '0.4rem 1rem', borderRadius: '8px', border: 'none', background: '#0f0e0d', color: 'white', cursor: 'pointer', transition: 'transform 0.15s, opacity 0.15s', fontSize: '0.82rem', opacity: newConvoMembers.length === 0 ? 0.4 : 1 }}>Start</button>
                  <button onClick={() => { setShowNewConvo(false); setNewConvoMembers([]); setNewConvoName('') }} style={{ padding: '0.4rem 1rem', borderRadius: '4px', border: '1px solid #e0d8cc', background: theme === 'dark' ? '#1e1e1e' : 'white', cursor: 'pointer', fontSize: '0.82rem' }}>Cancel</button>
                </div>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '280px 1fr', gap: '1rem', height: 'calc(100vh - 200px)' }}>
              {/* Conversation list */}
              <div style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', border: 'none', borderRadius: '14px', boxShadow: '0 2px 16px rgba(0,0,0,0.07)', overflowY: 'auto' }}>
                {conversations.length === 0 && <div style={{ padding: '2rem', textAlign: 'center', color: '#8a8070', fontSize: '0.85rem' }}>No conversations yet.<br/>Click "+ New" to start one.</div>}
                {conversations.map(convo => {
                  const otherMembers = convo.members.filter(id => id !== currentUser?.id)
                  const otherNames = otherMembers.map(id => userList.find(u => u.id === id)?.name || 'Unknown')
                  const displayName = convo.type === 'group' ? convo.name : otherNames[0] || 'Unknown'
                  const lastRead = convo.lastRead?.[currentUser?.id] || 0
                  const isActive = activeConvo?.id === convo.id
                  return (
                    <div key={convo.id} onClick={() => { setActiveConvo(convo); loadMessages(convo.id) }} style={{ padding: '0.85rem 1rem', borderBottom: '1px solid #f5f1ea', cursor: 'pointer', background: isActive ? '#f5f1ea' : 'white', transition: 'background 0.1s' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <div style={{ width: '34px', height: '34px', borderRadius: '50%', background: convo.type === 'group' ? '#3d5a6e' : '#0f0e0d', color: convo.type === 'group' ? 'white' : '#c9a84c', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem', fontWeight: '700', flexShrink: 0 }}>{convo.type === 'group' ? '👥' : displayName.slice(0,2).toUpperCase()}</div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: '0.85rem', fontWeight: '600', color: theme === 'dark' ? '#e8e2d9' : '#0f0e0d', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{displayName}</div>
                          {convo.lastMessage && <div style={{ fontSize: '0.72rem', color: '#8a8070', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{convo.lastMessage.senderName}: {convo.lastMessage.text}</div>}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Message view */}
              <div style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', border: 'none', borderRadius: '14px', boxShadow: '0 2px 16px rgba(0,0,0,0.07)', display: 'flex', flexDirection: 'column' }}>
                {!activeConvo ? (
                  <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#8a8070', fontSize: '0.85rem' }}>Select a conversation to start messaging</div>
                ) : (
                  <>
                    <div style={{ padding: '0.85rem 1.25rem', borderBottom: '1px solid #f0ece0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div style={{ fontWeight: '600', fontSize: '0.95rem' }}>{activeConvo.type === 'group' ? activeConvo.name : userList.find(u => u.id === activeConvo.members.find(m => m !== currentUser?.id))?.name || 'Unknown'}</div>
                        <div style={{ fontSize: '0.7rem', color: '#8a8070' }}>{activeConvo.type === 'group' ? activeConvo.members.length + ' members' : 'Direct message'}</div>
                      </div>
                      <button onClick={async () => { await fetch('/api/messages', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'delete_conversation', convoId: activeConvo.id, userId: currentUser?.id }) }); setActiveConvo(null); setConvoMessages([]); loadConversations() }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#ccc', fontSize: '0.75rem' }}>Delete</button>
                    </div>
                    <div style={{ flex: 1, overflowY: 'auto', background: theme === 'dark' ? '#121212' : 'transparent', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                      {convoMessages.length === 0 && <div style={{ textAlign: 'center', color: '#8a8070', fontSize: '0.82rem', marginTop: '2rem' }}>No messages yet. Say hello! 👋</div>}
                      {convoMessages.map(msg => {
                        const isMe = msg.senderId === currentUser?.id
                        return (
                          <div key={msg.id} style={{ display: 'flex', flexDirection: 'column', alignItems: isMe ? 'flex-end' : 'flex-start' }}>
                            {!isMe && <div style={{ fontSize: '0.65rem', color: '#8a8070', marginBottom: '0.15rem', marginLeft: '0.5rem' }}>{msg.senderName}</div>}
                            <div style={{ maxWidth: '70%', padding: '0.5rem 0.85rem', borderRadius: isMe ? '14px 14px 4px 14px' : '14px 14px 14px 4px', background: isMe ? '#0f0e0d' : '#f5f1ea', color: isMe ? 'white' : '#0f0e0d', fontSize: '0.85rem', lineHeight: '1.4' }}>{msg.text}</div>
                            <div style={{ fontSize: '0.6rem', color: '#ccc', marginTop: '0.15rem', marginLeft: isMe ? 0 : '0.5rem', marginRight: isMe ? '0.5rem' : 0 }}>{new Date(msg.timestamp).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</div>
                          </div>
                        )
                      })}
                    </div>
                    <div style={{ padding: '0.75rem 1rem', borderTop: '1px solid #f0ece0', display: 'flex', gap: '0.5rem' }}>
                      <input value={messageText} onChange={e => setMessageText(e.target.value)} onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendMessage()} placeholder="Type a message... (Enter to send)" style={{ flex: 1, padding: '0.5rem 0.85rem', borderRadius: '20px', border: theme === 'dark' ? '1px solid #333' : '1px solid #e0d8cc', fontSize: '0.85rem', outline: 'none' }} />
                      <button onClick={sendMessage} disabled={!messageText.trim()} style={{ padding: '0.5rem 1rem', borderRadius: '20px', border: 'none', background: '#0f0e0d', color: 'white', cursor: 'pointer', fontSize: '0.82rem', opacity: !messageText.trim() ? 0.4 : 1 }}>Send</button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </>
        )}

        {!drilldown && page === 'settings' && (
          <div style={{ marginBottom: '2rem' }}>
            <h2 style={{ fontSize: '1rem', marginBottom: '1rem', paddingBottom: '0.5rem', borderBottom: theme === 'dark' ? '1px solid #333' : '1px solid #e8e2d9', fontWeight: '600' }}>Notification Preferences</h2>
            <div style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', borderRadius: '12px', boxShadow: theme === 'dark' ? '0 2px 12px rgba(0,0,0,0.3)' : '0 2px 12px rgba(0,0,0,0.06)', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {[{key:'dueSoon',label:'Task due tomorrow',desc:'Email when a task assigned to you is due the next day'},{key:'overdue',label:'Task overdue',desc:'Email when a task assigned to you is past its due date'},{key:'newComment',label:'New project comment',desc:'Email when someone comments on a project discussion'},{key:'assigned',label:'Assigned to a task',desc:'Email when a task is assigned to you'}].map(({key,label,desc}) => (
                <div key={key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '0.75rem', borderBottom: '1px solid #f4f0e8' }}>
                  <div><div style={{ fontSize: '0.88rem', fontWeight: '500' }}>{label}</div><div style={{ fontSize: '0.74rem', color: '#8a8070' }}>{desc}</div></div>
                  <div onClick={() => setNotifPrefs(p => ({...p,[key]:!p[key]}))} style={{ width: '40px', height: '22px', borderRadius: '11px', background: notifPrefs[key] ? '#0f0e0d' : '#e0d8cc', cursor: 'pointer', position: 'relative', transition: 'background 0.2s', flexShrink: 0 }}>
                    <div style={{ position: 'absolute', top: '3px', left: notifPrefs[key] ? '21px' : '3px', width: '16px', height: '16px', borderRadius: '50%', background: notifPrefs[key] ? '#c9a84c' : 'white', transition: 'left 0.2s' }} />
                  </div>
                </div>
              ))}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginTop: '0.25rem' }}>
                <button onClick={async () => { await fetch('/api/notifications', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'save_prefs',userId:currentUser.id,...notifPrefs})}); setNotifPrefsSaved(true); setTimeout(()=>setNotifPrefsSaved(false),2000) }} style={{ padding: '0.5rem 1.25rem', borderRadius: '8px', border: 'none', background: '#0f0e0d', color: 'white', cursor: 'pointer', fontSize: '0.85rem', fontWeight: '500' }}>Save Preferences</button>
                {notifPrefsSaved && <span style={{ fontSize: '0.8rem', color: '#4a6741' }}>Saved!</span>}
              </div>
              {!currentUser?.email && <p style={{ fontSize: '0.75rem', color: '#b85c38', margin: 0 }}>Add an email to your account to receive notifications.</p>}
            </div>
          </div>
        )}

        {!drilldown && page === 'settings' && currentUser?.role === 'admin' && (
          <>
            <div style={{ marginBottom: '1.5rem' }}>
              <h1 style={{ fontSize: isMobile ? '1.4rem' : '1.8rem', margin: '0 0 0.25rem 0' }}>Settings</h1>
            
            {/* Theme Toggle */}
            <div style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', borderRadius: '12px', boxShadow: theme === 'dark' ? '0 2px 12px rgba(0,0,0,0.3)' : '0 2px 12px rgba(0,0,0,0.06)', padding: '1.25rem', marginBottom: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.9rem', color: theme === 'dark' ? '#e8e2d9' : '#1a1814' }}>Appearance</div>
                  <div style={{ fontSize: '0.78rem', color: '#8a8070', marginTop: '0.2rem' }}>{theme === 'dark' ? 'Dark mode' : 'Light mode'}</div>
                </div>
                <button onClick={toggleTheme} style={{ width: '48px', height: '26px', borderRadius: '13px', border: 'none', background: theme === 'dark' ? '#c9a84c' : '#e0d8cc', cursor: 'pointer', position: 'relative', transition: 'background 0.2s' }}>
                  <div style={{ width: '22px', height: '22px', borderRadius: '50%', background: 'white', position: 'absolute', top: '2px', left: theme === 'dark' ? '24px' : '2px', transition: 'left 0.2s', boxShadow: '0 1px 3px rgba(0,0,0,0.2)' }} />
                </button>
              </div>
            </div>
              <p style={{ color: '#8a8070', fontSize: '0.8rem', margin: 0 }}>Manage user accounts</p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: '1.5rem' }}>
              <div style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', border: 'none', borderRadius: '12px', boxShadow: '0 2px 12px rgba(0,0,0,0.06)', padding: '1.25rem' }}>
                <h2 style={{ fontSize: '0.95rem', margin: '0 0 1rem 0' }}>Create User Account</h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  <div>
                    <label style={labelStyle}>Full Name</label>
                    <input value={newUserForm.name} onChange={e => setNewUserForm(f => ({ ...f, name: e.target.value }))} placeholder="Jane Smith" style={inputStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>Username</label>
                    <input value={newUserForm.username} onChange={e => setNewUserForm(f => ({ ...f, username: e.target.value }))} placeholder="janesmith" style={inputStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>Password</label>
                    <input type="password" value={newUserForm.password} onChange={e => setNewUserForm(f => ({ ...f, password: e.target.value }))} placeholder="••••••••" style={inputStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>Email</label>
                    <input value={newUserForm.email || ''} onChange={e => setNewUserForm(f => ({ ...f, email: e.target.value }))} placeholder="jane@company.com" style={inputStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>Role</label>
                    <select value={newUserForm.role} onChange={e => setNewUserForm(f => ({ ...f, role: e.target.value }))} style={inputStyle}>
                      <option value="member">Member</option>
                      <option value="admin">Admin</option>
                      <option value="developer">Developer</option>
                      <option value="guest">Guest (read-only)</option>
                    </select>
                  </div>
                  {userMgmtError && <p style={{ color: '#b85c38', fontSize: '0.8rem', margin: 0 }}>{userMgmtError}</p>}
                  {userMgmtSuccess && <p style={{ color: '#4a6741', fontSize: '0.8rem', margin: 0 }}>{userMgmtSuccess}</p>}
                  <button onClick={async () => {
                    setUserMgmtError('')
                    setUserMgmtSuccess('')
                    if (!newUserForm.name || !newUserForm.username || !newUserForm.password) { setUserMgmtError('All fields required'); return }
                    const res = await fetch('/api/users', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'create', ...newUserForm }) })
                    const data = await res.json()
                    if (data.success) {
                      setUserMgmtSuccess('User created!')
                      setNewUserForm({ name: '', username: '', password: '', email: '', role: 'member' })
                      const r2 = await fetch('/api/users?action=list')
                      const listed = r2.ok ? await r2.json() : []
                      setUserList(Array.isArray(listed) ? listed : [])
                    } else {
                      setUserMgmtError(data.error || 'Failed')
                    }
                  }} style={{ padding: '0.5rem', borderRadius: '8px', border: 'none', background: '#0f0e0d', color: 'white', cursor: 'pointer', transition: 'transform 0.15s, opacity 0.15s', fontSize: '0.85rem', fontWeight: '500' }}>Create Account</button>
                </div>
              </div>

              <div style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', border: 'none', borderRadius: '12px', boxShadow: '0 2px 12px rgba(0,0,0,0.06)', padding: '1.25rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                  <h2 style={{ fontSize: '0.95rem', margin: 0 }}>User Accounts</h2>
                  <button onClick={async () => { const r = await fetch('/api/users?action=list'); const listed = r.ok ? await r.json() : []; setUserList(Array.isArray(listed) ? listed : []) }} style={{ fontSize: '0.75rem', padding: '0.25rem 0.6rem', borderRadius: '4px', border: '1px solid #e0d8cc', background: theme === 'dark' ? '#1e1e1e' : 'white', cursor: 'pointer' }}>Refresh</button>
                </div>
                {userList.length === 0 && <p style={{ color: '#8a8070', fontSize: '0.8rem' }}>Click Refresh to load users</p>}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {userList.map(u => (
                    <div key={u.id} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.6rem 0.75rem', border: '1px solid #f0ece0', borderRadius: '6px' }}>
                      <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#0f0e0d', color: '#c9a84c', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem', fontWeight: '700', flexShrink: 0 }}>{u.name.split(' ').map(n => n[0]).join('').slice(0,2).toUpperCase()}</div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: '0.85rem', fontWeight: '500' }}>{u.name}</div>
                        <div style={{ fontSize: '0.72rem', color: '#8a8070' }}>@{u.username} · {u.role}</div>
                      </div>
                      <div style={{ display: 'flex', gap: '0.35rem', flexShrink: 0 }}>
                        <button onClick={() => { setEditingUser(u); setEditUserForm({ name: u.name, email: u.email || '', role: u.role }) }} style={{ padding: '0.2rem 0.5rem', borderRadius: '4px', border: '1px solid #e0d8cc', background: theme === 'dark' ? '#1e1e1e' : 'white', fontSize: '0.7rem', cursor: 'pointer', color: '#3a3530' }}>Edit</button>
                        <button onClick={() => { setResetPasswordUser(u); setNewPassword('') }} style={{ padding: '0.2rem 0.5rem', borderRadius: '4px', border: '1px solid #e0d8cc', background: theme === 'dark' ? '#1e1e1e' : 'white', fontSize: '0.7rem', cursor: 'pointer', color: '#3a3530' }}>Reset PW</button>
                        {u.id !== currentUser?.id && (
                          <button onClick={async () => {
                            if (!confirm('Delete ' + u.name + '?')) return
                            await fetch('/api/users', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'delete', userId: u.id }) })
                            const r = await fetch('/api/users?action=list')
                            const listed = r.ok ? await r.json() : []
                            setUserList(Array.isArray(listed) ? listed : [])
                          }} style={{ padding: '0.2rem 0.5rem', borderRadius: '4px', border: '1px solid #fde8e8', background: '#fde8e8', fontSize: '0.7rem', cursor: 'pointer', color: '#b85c38' }}>Remove</button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}

        {editingUser && (
          <div style={{ position: 'fixed', inset: 0, background: theme === 'dark' ? 'rgba(0,0,0,0.7)' : 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', borderRadius: '14px', padding: '1.5rem', width: '400px', maxWidth: '90vw' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Edit User</h2>
                <button onClick={() => setEditingUser(null)} style={{ background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer', color: '#8a8070' }}>✕</button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <div>
                  <label style={{ fontSize: '0.75rem', color: '#8a8070', display: 'block', marginBottom: '0.3rem' }}>Full Name</label>
                  <input value={editUserForm.name} onChange={e => setEditUserForm(f => ({ ...f, name: e.target.value }))} style={{ width: '100%', padding: '0.5rem 0.75rem', borderRadius: '8px', border: theme === 'dark' ? '1px solid #333' : '1px solid #e0d8cc', fontSize: '0.9rem', boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: '#8a8070', display: 'block', marginBottom: '0.3rem' }}>Email</label>
                  <input value={editUserForm.email} onChange={e => setEditUserForm(f => ({ ...f, email: e.target.value }))} style={{ width: '100%', padding: '0.5rem 0.75rem', borderRadius: '8px', border: theme === 'dark' ? '1px solid #333' : '1px solid #e0d8cc', fontSize: '0.9rem', boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: '#8a8070', display: 'block', marginBottom: '0.3rem' }}>Role</label>
                  <select value={editUserForm.role} onChange={e => setEditUserForm(f => ({ ...f, role: e.target.value }))} style={{ width: '100%', padding: '0.5rem 0.75rem', borderRadius: '8px', border: theme === 'dark' ? '1px solid #333' : '1px solid #e0d8cc', fontSize: '0.9rem', boxSizing: 'border-box' }}>
                    <option value="member">Member</option>
                    <option value="admin">Admin</option>
                    <option value="developer">Developer</option>
                    <option value="guest">Guest (read-only)</option>
                  </select>
                </div>
                <button onClick={async () => {
                  await fetch('/api/users', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'update', userId: editingUser.id, ...editUserForm }) })
                  const r = await fetch('/api/users?action=list')
                  const listed = r.ok ? await r.json() : []
                  setUserList(Array.isArray(listed) ? listed : [])
                  setEditingUser(null)
                }} style={{ padding: '0.6rem', borderRadius: '8px', border: 'none', background: '#0f0e0d', color: 'white', cursor: 'pointer', fontWeight: '500' }}>Save Changes</button>
              </div>
            </div>
          </div>
        )}

        {resetPasswordUser && (
          <div style={{ position: 'fixed', inset: 0, background: theme === 'dark' ? 'rgba(0,0,0,0.7)' : 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', borderRadius: '14px', padding: '1.5rem', width: '400px', maxWidth: '90vw' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Reset Password</h2>
                <button onClick={() => setResetPasswordUser(null)} style={{ background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer', color: '#8a8070' }}>✕</button>
              </div>
              <p style={{ margin: '0 0 1rem', fontSize: '0.85rem', color: '#8a8070' }}>Set a new password for <strong>{resetPasswordUser.name}</strong></p>
              <input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="New password" style={{ width: '100%', padding: '0.5rem 0.75rem', borderRadius: '8px', border: theme === 'dark' ? '1px solid #333' : '1px solid #e0d8cc', fontSize: '0.9rem', boxSizing: 'border-box', marginBottom: '0.75rem' }} />
              <button onClick={async () => {
                if (!newPassword) return
                await fetch('/api/users', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'reset_password_admin', userId: resetPasswordUser.id, newPassword }) })
                setResetPasswordUser(null)
                setNewPassword('')
              }} style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', border: 'none', background: '#0f0e0d', color: 'white', cursor: 'pointer', fontWeight: '500' }}>Reset Password</button>
            </div>
          </div>
        )}

        {!drilldown && page === 'team' && (() => {
          const subsidiaries = ['Nectera Holdings', 'Xtract Environmental Services', 'Bug Control Specialist', 'Lush Green Landscapes']
          const unassigned = employees.filter(e => !e.company)
          return (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <div>
                  <h1 style={{ fontSize: isMobile ? '1.4rem' : '1.8rem', margin: '0 0 0.25rem 0' }}>Team Directory</h1>
                  <p style={{ color: '#8a8070', margin: 0, fontSize: '0.8rem' }}>{employees.length} contact{employees.length !== 1 ? 's' : ''} across {subsidiaries.filter(s => employees.some(e => e.company === s)).length} companies</p>
                </div>
                {!isGuest && <button onClick={() => { setEmployeeForm({ name: '', role: '', company: '', phone: '', email: '', photo: '', department: '', startDate: '', notes: '' }); setEditingEmployee(null); setShowEmployeeModal(true) }} style={{ padding: isMobile ? '0.4rem 0.75rem' : '0.5rem 1.25rem', borderRadius: '8px', border: 'none', background: '#0f0e0d', color: 'white', cursor: 'pointer', fontSize: isMobile ? '0.75rem' : '0.85rem', fontWeight: '500' }}>+ Contact</button>}
              </div>

              {employees.length === 0 && (
                <div style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', borderRadius: '12px', boxShadow: theme === 'dark' ? '0 2px 12px rgba(0,0,0,0.3)' : '0 2px 12px rgba(0,0,0,0.06)', padding: '3rem', textAlign: 'center', color: '#8a8070' }}>
                  <div style={{ fontSize: '0.9rem', marginBottom: '0.5rem' }}>No contacts yet</div>
                  <div style={{ fontSize: '0.8rem' }}>Click "+ Contact" to get started</div>
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                {subsidiaries.filter(s => employees.some(e => e.company === s)).map(subsidiary => {
                  const group = employees.filter(e => e.company === subsidiary)
                  return (
                    <div key={subsidiary}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem', paddingBottom: '0.5rem', borderBottom: theme === 'dark' ? '1px solid #333' : '1px solid #e8e2d9' }}>
                        <h2 style={{ margin: 0, fontSize: '1rem', fontFamily: "'DM Serif Display', serif", fontWeight: '400', color: theme === 'dark' ? '#e8e2d9' : '#1a1814' }}>{subsidiary}</h2>
                        <span style={{ fontSize: '0.72rem', color: '#a09880', background: theme === 'dark' ? '#2a2825' : '#f0ece0', padding: '0.15rem 0.5rem', borderRadius: '10px' }}>{group.length}</span>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(auto-fill, minmax(300px, 1fr))', gap: '0.75rem' }}>
                        {group.map((emp, idx) => {
                          const globalIdx = employees.indexOf(emp)
                          const initials = emp.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
                          return (
                            <div key={idx} style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', borderRadius: '12px', boxShadow: theme === 'dark' ? '0 2px 12px rgba(0,0,0,0.3)' : '0 2px 12px rgba(0,0,0,0.06)', padding: '1.25rem' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', marginBottom: '0.85rem' }}>
                                {emp.photo ? (
                                  <img src={emp.photo} alt={emp.name} style={{ width: '44px', height: '44px', borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }} />
                                ) : (
                                  <div style={{ width: '44px', height: '44px', borderRadius: '50%', background: '#0f0e0d', color: '#c9a84c', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.9rem', fontWeight: '600', flexShrink: 0 }}>{initials}</div>
                                )}
                                <div style={{ minWidth: 0, flex: 1 }}>
                                  <div style={{ fontWeight: '600', fontSize: '0.92rem' }}>{emp.name}</div>
                                  {emp.role && <div style={{ fontSize: '0.75rem', color: '#8a8070' }}>{emp.role}</div>}
                                  {emp.department && <div style={{ fontSize: '0.7rem', color: '#a09880' }}>{emp.department}</div>}
                                </div>
                                {!isGuest && <div style={{ display: 'flex', gap: '0.35rem', flexShrink: 0 }}>
                                  <button onClick={() => { setEmployeeForm({...emp, department: emp.department||'', startDate: emp.startDate||'', notes: emp.notes||''}); setEditingEmployee(globalIdx); setShowEmployeeModal(true) }} style={{ padding: '0.2rem 0.5rem', borderRadius: '4px', border: '1px solid #e0d8cc', background: theme === 'dark' ? '#1e1e1e' : 'white', fontSize: '0.68rem', cursor: 'pointer', color: '#3a3530' }}>Edit</button>
                                  <button onClick={() => deleteEmployee(globalIdx)} style={{ padding: '0.2rem 0.5rem', borderRadius: '4px', border: '1px solid #fde8e8', background: '#fde8e8', fontSize: '0.68rem', cursor: 'pointer', color: '#b85c38' }}>✕</button>
                                </div>}
                              </div>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', fontSize: '0.76rem', borderTop: '1px solid #f4f0e8', paddingTop: '0.75rem' }}>
                                {emp.email && <a href={'mailto:' + emp.email} style={{ color: '#3d5a6e', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><rect x="1" y="2" width="10" height="8" rx="1.5" fill="#3d5a6e" opacity="0.7"/><path d="M1 3 L6 7 L11 3" stroke="white" strokeWidth="1" fill="none"/></svg>{emp.email}
                                </a>}
                                {emp.phone && <a href={'tel:' + emp.phone} style={{ color: theme === 'dark' ? '#d4cfc6' : '#3a3530', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M2 1.5 C2 1.5 3.5 1.5 4 3 L4.5 4.5 C4.5 4.5 3 5 3.5 6.5 C4 8 5.5 9.5 7 10 C8.5 10.5 8.5 9 8.5 9 L10 9.5 C11.5 10 11.5 11.5 11.5 11.5 C11.5 11.5 10 12.5 8.5 11.5 C5 9.5 2.5 7 1.5 3.5 C0.5 0.5 2 1.5 2 1.5Z" fill="#3a3530" opacity="0.7"/></svg>{emp.phone}
                                </a>}
                                {emp.startDate && <div style={{ color: '#a09880', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><rect x="1" y="2" width="10" height="9" rx="1.5" fill="#a09880" opacity="0.5"/><rect x="1" y="2" width="10" height="3.5" rx="1.5" fill="#a09880" opacity="0.7"/><rect x="3.5" y="0.5" width="1.5" height="3" rx="0.75" fill="#a09880"/><rect x="7" y="0.5" width="1.5" height="3" rx="0.75" fill="#a09880"/></svg>
                                  Since {new Date(emp.startDate + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                                </div>}
                                {emp.notes && <div style={{ color: '#8a8070', fontStyle: 'italic', marginTop: '0.2rem' }}>{emp.notes}</div>}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
                {unassigned.length > 0 && (
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem', paddingBottom: '0.5rem', borderBottom: theme === 'dark' ? '1px solid #333' : '1px solid #e8e2d9' }}>
                      <h2 style={{ margin: 0, fontSize: '1rem', fontFamily: "'DM Serif Display', serif", fontWeight: '400', color: '#a09880' }}>Unassigned</h2>
                      <span style={{ fontSize: '0.72rem', color: '#a09880', background: theme === 'dark' ? '#2a2825' : '#f0ece0', padding: '0.15rem 0.5rem', borderRadius: '10px' }}>{unassigned.length}</span>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(auto-fill, minmax(300px, 1fr))', gap: '0.75rem' }}>
                      {unassigned.map((emp, idx) => {
                        const globalIdx = employees.indexOf(emp)
                        const initials = emp.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
                        return (
                          <div key={idx} style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', borderRadius: '12px', boxShadow: theme === 'dark' ? '0 2px 12px rgba(0,0,0,0.3)' : '0 2px 12px rgba(0,0,0,0.06)', padding: '1.25rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                              <div style={{ width: '44px', height: '44px', borderRadius: '50%', background: '#0f0e0d', color: '#c9a84c', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.9rem', fontWeight: '600', flexShrink: 0 }}>{initials}</div>
                              <div style={{ flex: 1 }}>
                                <div style={{ fontWeight: '600', fontSize: '0.92rem' }}>{emp.name}</div>
                                {emp.role && <div style={{ fontSize: '0.75rem', color: '#8a8070' }}>{emp.role}</div>}
                              </div>
                              <div style={{ display: 'flex', gap: '0.35rem' }}>
                                <button onClick={() => { setEmployeeForm({...emp, department: emp.department||'', startDate: emp.startDate||'', notes: emp.notes||''}); setEditingEmployee(globalIdx); setShowEmployeeModal(true) }} style={{ padding: '0.2rem 0.5rem', borderRadius: '4px', border: '1px solid #e0d8cc', background: theme === 'dark' ? '#1e1e1e' : 'white', fontSize: '0.68rem', cursor: 'pointer' }}>Edit</button>
                                <button onClick={() => deleteEmployee(globalIdx)} style={{ padding: '0.2rem 0.5rem', borderRadius: '4px', border: '1px solid #fde8e8', background: '#fde8e8', fontSize: '0.68rem', cursor: 'pointer', color: '#b85c38' }}>✕</button>
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>
            </>
          )
        })()}
      </div>


      {/* Quick Add FAB */}
      {!isGuest && !aiOpen && (
        <div style={{ position: 'fixed', bottom: isMobile ? '1rem' : '1.5rem', right: isMobile ? '4.5rem' : '5rem', zIndex: 490 }}>
          {quickAddOpen && (
            <div style={{ position: 'absolute', bottom: '52px', right: 0, background: theme === 'dark' ? '#1e1e1e' : 'white', borderRadius: '12px', boxShadow: '0 4px 24px rgba(0,0,0,0.15)', padding: '0.4rem', display: 'flex', flexDirection: 'column', gap: '0.15rem', minWidth: '160px' }}>
              <button onClick={() => { setQuickAddOpen(false); setLightTaskForm({ name: '', assignedTo: '', dueDate: '', priority: 'Medium', company: '', status: 'Not Started', notes: '', recurrence: 'none' }); setEditingLightTask(null); setShowLightTaskModal(true) }} style={{ background: 'none', border: 'none', padding: '0.55rem 0.75rem', cursor: 'pointer', fontSize: '0.82rem', color: theme === 'dark' ? '#d4cfc6' : '#1a1814', borderRadius: '8px', textAlign: 'left', display: 'flex', alignItems: 'center', gap: '0.5rem' }} onMouseEnter={e => e.target.style.background = theme === 'dark' ? '#2a2825' : '#f5f1ea'} onMouseLeave={e => e.target.style.background = 'transparent'}>
                <svg width="16" height="16" viewBox="0 0 18 18" fill="none"><rect x="2" y="1" width="14" height="16" rx="2" fill="#c9a84c" opacity="0.7"/><path d="M6 9L8.5 11.5L13 6" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg> New Task
              </button>
              <button onClick={() => { setQuickAddOpen(false); setPage('notes'); const co = selectedNoteCompany || 'Nectera Holdings'; const newNote = { id: Date.now().toString(), title: '', content: '', createdAt: new Date().toISOString(), pinned: false }; const updated = { ...notes, [co]: [newNote, ...(notes[co] || [])] }; setNotes(updated); setSelectedNoteId(newNote.id); setNoteEditTitle(''); setNoteEditContent(''); fetch('/api/notes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ company: co, notes: updated[co] }) }).catch(() => {}) }} style={{ background: 'none', border: 'none', padding: '0.55rem 0.75rem', cursor: 'pointer', fontSize: '0.82rem', color: theme === 'dark' ? '#d4cfc6' : '#1a1814', borderRadius: '8px', textAlign: 'left', display: 'flex', alignItems: 'center', gap: '0.5rem' }} onMouseEnter={e => e.target.style.background = theme === 'dark' ? '#2a2825' : '#f5f1ea'} onMouseLeave={e => e.target.style.background = 'transparent'}>
                <svg width="16" height="16" viewBox="0 0 18 18" fill="none"><rect x="2" y="1" width="12" height="16" rx="2" fill="#6b6560" opacity="0.7"/><rect x="5" y="1" width="12" height="16" rx="2" fill="#6b6560"/><rect x="7.5" y="5" width="7" height="1.5" rx="0.75" fill="#fff" opacity="0.9"/><rect x="7.5" y="8.5" width="5" height="1.5" rx="0.75" fill="#fff" opacity="0.6"/><rect x="7.5" y="12" width="6" height="1.5" rx="0.75" fill="#fff" opacity="0.4"/></svg> New Note
              </button>
              <button onClick={() => { setQuickAddOpen(false); setPage('calendar') }} style={{ background: 'none', border: 'none', padding: '0.55rem 0.75rem', cursor: 'pointer', fontSize: '0.82rem', color: theme === 'dark' ? '#d4cfc6' : '#1a1814', borderRadius: '8px', textAlign: 'left', display: 'flex', alignItems: 'center', gap: '0.5rem' }} onMouseEnter={e => e.target.style.background = theme === 'dark' ? '#2a2825' : '#f5f1ea'} onMouseLeave={e => e.target.style.background = 'transparent'}>
                <svg width="16" height="16" viewBox="0 0 18 18" fill="none"><rect x="1" y="3" width="16" height="14" rx="2" fill="#6b6560" opacity="0.7"/><rect x="1" y="3" width="16" height="5" rx="2" fill="#6b6560"/><rect x="5" y="1" width="2" height="4" rx="1" fill="#3a3530"/><rect x="11" y="1" width="2" height="4" rx="1" fill="#3a3530"/><rect x="4" y="11" width="2.5" height="2.5" rx="0.5" fill="#fff" opacity="0.8"/><rect x="7.75" y="11" width="2.5" height="2.5" rx="0.5" fill="#fff" opacity="0.5"/></svg> New Event
              </button>
            </div>
          )}
          <button onClick={() => setQuickAddOpen(!quickAddOpen)} style={{ width: '42px', height: '42px', borderRadius: '50%', background: '#c9a84c', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 12px rgba(201,168,76,0.4)', transition: 'transform 0.2s', transform: quickAddOpen ? 'rotate(45deg)' : 'none' }}>
            <svg width="18" height="18" viewBox="0 0 16 16" fill="none"><path d="M8 2V14M2 8H14" stroke="#0f0e0d" strokeWidth="2" strokeLinecap="round"/></svg>
          </button>
        </div>
      )}

      {/* AI Chat Bubble */}
      {!isGuest && (
        <div style={{ position: 'fixed', bottom: isMobile ? '1rem' : '1.5rem', right: isMobile ? '1rem' : '1.5rem', zIndex: 500, display: (activeCommentProject || (page === 'notes' && selectedNoteId)) ? 'none' : 'block' }}>
          {aiOpen && (
            <div style={noraExpanded ? { position: 'fixed', inset: 0, zIndex: 300, background: theme === 'dark' ? '#1e1e1e' : 'white', display: 'flex', flexDirection: 'column', overflow: 'hidden' } : { position: 'absolute', bottom: '60px', right: 0, ...(noraExpanded ? { position: 'fixed', inset: 0, zIndex: 300, width: '100%', maxHeight: '100%', borderRadius: 0 } : { width: isMobile ? 'calc(100vw - 2rem)' : '380px', maxHeight: '520px', borderRadius: '16px' }), background: theme === 'dark' ? '#1e1e1e' : 'white', boxShadow: '0 8px 40px rgba(0,0,0,0.18)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              {/* Header */}
              <div style={{ background: '#0f0e0d', padding: '0.9rem 1.1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: '#c9a84c', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: '700', color: theme === 'dark' ? '#e8e2d9' : '#0f0e0d' }}>N</div>
                  <div>
                    <div style={{ color: '#f5f1ea', fontSize: '0.88rem', fontWeight: '600' }}>Nora</div>
                    <div style={{ color: '#8a8070', fontSize: '0.65rem' }}>Nectera AI Assistant</div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <button onClick={() => { fetch('/api/memory?userId=' + currentUser?.id).then(r => r.json()).then(d => setNoraMemories(d.memories || [])); setShowMemoryPanel(!showMemoryPanel) }} style={{ background: showMemoryPanel ? '#c9a84c' : 'none', border: 'none', color: showMemoryPanel ? '#0f0e0d' : '#8a8070', cursor: 'pointer', padding: '0.2rem 0.35rem', display: 'flex', alignItems: 'center', fontSize: '0.8rem', lineHeight: 1, borderRadius: '4px', transition: 'all 0.15s' }} title="Nora's Memory">🧠</button>
                  <button onClick={function() { setNoraExpanded(!noraExpanded) }} style={{ background: 'none', border: 'none', color: '#f5f1ea', cursor: 'pointer', padding: '0.2rem', fontSize: '1.1rem', lineHeight: 1 }}>{noraExpanded ? '⊖' : '⊕'}</button>
                  <button onClick={function() { setAiOpen(false); setNoraExpanded(false) }} style={{ background: 'none', border: 'none', color: '#8a8070', cursor: 'pointer', fontSize: '1rem' }}>✕</button>
                </div>
              </div>
              {/* Memory Panel */}
              {showMemoryPanel && <div style={{ background: theme === 'dark' ? '#1a1a1a' : '#faf8f4', borderBottom: theme === 'dark' ? '1px solid #333' : '1px solid #e8e2d9', padding: '0.75rem 1rem', maxHeight: '200px', overflowY: 'auto' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <span style={{ fontSize: '0.75rem', fontWeight: 600, color: theme === 'dark' ? '#e8e2d9' : '#1a1814' }}>🧠 Nora's Memory</span>
                  {noraMemories.length > 0 && <button onClick={() => { fetch('/api/memory', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: currentUser?.id, action: 'clear' }) }).then(() => setNoraMemories([])) }} style={{ fontSize: '0.65rem', color: '#b85c38', background: 'none', border: 'none', cursor: 'pointer' }}>Clear all</button>}
                </div>
                {noraMemories.length === 0 ? <div style={{ fontSize: '0.72rem', color: '#8a8070', fontStyle: 'italic' }}>No memories yet. Nora will remember key details from your conversations.</div> : noraMemories.map((m, idx) => <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem', padding: '0.3rem 0', borderBottom: idx < noraMemories.length - 1 ? '1px solid #ede8df' : 'none' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: '0.72rem', color: theme === 'dark' ? '#e8e2d9' : '#1a1814', lineHeight: 1.4 }}>{m.fact}</div>
                    <div style={{ fontSize: '0.6rem', color: '#a89f91', marginTop: '0.1rem' }}>{m.date}</div>
                  </div>
                  <button onClick={() => { fetch('/api/memory', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: currentUser?.id, action: 'delete', memoryIndex: idx }) }).then(r => r.json()).then(d => setNoraMemories(d.memories || [])) }} style={{ fontSize: '0.65rem', color: '#b85c38', background: 'none', border: 'none', cursor: 'pointer', flexShrink: 0, padding: '0.1rem' }}>✕</button>
                </div>)}
              </div>}
              {/* Messages */}
              <div style={{ flex: 1, overflowY: 'auto', background: theme === 'dark' ? '#121212' : 'transparent', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem', maxHeight: noraExpanded ? 'none' : '360px' }}>
                {aiMessages.map((msg, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start' }}>
                    <div style={{ maxWidth: '85%', padding: msg.role === 'action' ? '0.75rem 0.9rem' : '0.6rem 0.85rem', borderRadius: msg.role === 'user' ? '12px 12px 2px 12px' : '12px 12px 12px 2px', border: msg.role === 'action' ? (theme === 'dark' ? '1px solid #333' : '1px solid #e0d8cc') : 'none', boxShadow: msg.role === 'action' ? '0 1px 4px rgba(0,0,0,0.06)' : 'none', background: msg.role === 'user' ? '#0f0e0d' : msg.role === 'action' ? (theme === 'dark' ? '#1e1e1e' : '#ffffff') : (theme === 'dark' ? '#2a2825' : '#f4f0e8'), color: msg.role === 'user' ? '#f5f1ea' : msg.role === 'action' ? '#1a1814' : '#1a1814', fontSize: '0.82rem', lineHeight: 1.5 }}>
                      {msg.role === 'action' ? <div style={{ padding: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.6rem', paddingBottom: '0.5rem', borderBottom: theme === 'dark' ? '1px solid #333' : '1px solid #e8e2d9' }}>
                            <span style={{ fontSize: '1rem' }}>{msg.actionType === 'calendar_create' ? '📅' : msg.actionType === 'task_create' ? '✅' : msg.actionType === 'note_create' ? '📝' : '💬'}</span>
                            <span style={{ fontWeight: 600, fontSize: '0.8rem', color: theme === 'dark' ? '#e8e2d9' : '#1a1814' }}>{msg.actionType === 'calendar_create' ? 'New Calendar Event' : msg.actionType === 'task_create' ? 'New Task' : msg.actionType === 'note_create' ? 'New Note' : 'Send Message'}</span>
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                          {Object.entries(msg.actionData).filter(([,v]) => v).map(([k,v]) => {
                            const labels = { name: 'Task', title: 'Title', date: 'Date', time: 'Time', dueDate: 'Due Date', companyKey: 'Company', company: 'Company', lead: 'Assigned To', status: 'Status', priority: 'Priority', notes: 'Notes', content: 'Content', recipientName: 'To', text: 'Message' }
                            const vals = { nectera: 'Nectera Holdings', xtract: 'Xtract Environmental', bcs: 'Bug Control Specialist', lush: 'Lush Green Landscapes' }
                            const displayVal = k === 'companyKey' ? (vals[v] || String(v)) : String(v)
                            return <div key={k} style={{ display: 'flex', gap: '0.5rem', fontSize: '0.75rem', lineHeight: 1.4 }}><span style={{ color: '#8a8070', minWidth: '5rem', flexShrink: 0 }}>{labels[k] || k}</span><span style={{ color: theme === 'dark' ? '#e8e2d9' : '#1a1814', fontWeight: 500 }}>{displayVal}</span></div>
                          })}
                          </div>
                          {msg.done === 'loading' && <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.7rem', fontSize: '0.75rem', color: '#8a8070' }}><span style={{ display: 'inline-block', width: '0.75rem', height: '0.75rem', border: '2px solid #e0d8cc', borderTopColor: '#4a6741', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />Executing...</div>}
                          {!msg.done && <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.7rem', paddingTop: '0.5rem', borderTop: theme === 'dark' ? '1px solid #333' : '1px solid #e8e2d9' }}>
                            <button onClick={async () => {
                              setAiMessages(p => p.map((m, j) => j === i ? { ...m, done: 'loading' } : m))
                              const a = { type: msg.actionType, data: msg.actionData }
                              try {
                                if (a.type === 'calendar_create') {
                                  await fetch('/api/calendar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'create', title: a.data.title, date: a.data.date, time: a.data.time || '', company: a.data.company || '', notes: a.data.notes || '', createdBy: currentUser?.name || '' }) })
                                  fetch('/api/calendar').then(r => r.json()).then(d => setCalendarEvents(Array.isArray(d) ? d : d.events || []))
                                } else if (a.type === 'task_create') {
                                  await fetch('/api/tasks/create', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ companyKey: a.data.companyKey || 'nectera', name: a.data.name, lead: a.data.lead || '', status: a.data.status || 'Not Started', priority: a.data.priority || 'Medium', dueDate: a.data.dueDate || '', notes: a.data.notes || '' }) })
                                  fetch('/api/tasks?company=all').then(r => r.json()).then(d => setTasks(d.tasks || []))
                                } else if (a.type === 'note_create') {
                                  const co = a.data.company || 'Nectera Holdings'
                                  const cur = notes[co] || []
                                  const nn = { id: Date.now(), title: a.data.title, content: a.data.content || '', date: new Date().toISOString().split('T')[0] }
                                  await fetch('/api/notes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ company: co, notes: [nn, ...cur] }) })
                                  setNotes(p => ({ ...p, [co]: [nn, ...cur] }))
                                } else if (a.type === 'message_send') {
                                  const rec = employees.find(e => e.name.toLowerCase().includes(a.data.recipientName.toLowerCase()))
                                  if (rec) {
                                    const convos = await fetch('/api/messages?action=conversations&userId=' + currentUser.id).then(r => r.json())
                                    const ex = convos.find(c => c.members.includes(String(rec.id)) && c.members.includes(String(currentUser.id)))
                                    if (ex) await fetch('/api/messages', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'send_message', convoId: ex.id, senderId: currentUser.id, senderName: currentUser.name, text: a.data.text }) })
                                  }
                                }
                                setAiMessages(p => p.map((m, j) => j === i ? { ...m, done: 'confirmed' } : m))
                                setAiMessages(p => [...p, { role: 'assistant', content: '✓ Done! Action completed successfully.\n\n—Nora' }])
                              } catch(err) {
                                setAiMessages(p => p.map((m, j) => j === i ? { ...m, done: 'error' } : m))
                                setAiMessages(p => [...p, { role: 'assistant', content: 'Sorry, there was an error. Please try again.\n\n—Nora' }])
                              }
                            }} style={{ padding: '0.4rem 1.2rem', borderRadius: '6px', border: 'none', background: '#4a6741', color: 'white', fontSize: '0.75rem', cursor: 'pointer', fontWeight: 600, transition: 'opacity 0.15s' }}>✓ Confirm</button>
                            <button onClick={() => {
                              setAiMessages(p => p.map((m, j) => j === i ? { ...m, done: 'cancelled' } : m))
                              setAiMessages(p => [...p, { role: 'assistant', content: 'No problem, cancelled that action.\n\n—Nora' }])
                            }} style={{ padding: '0.4rem 1.2rem', borderRadius: '6px', border: theme === 'dark' ? '1px solid #333' : '1px solid #e0d8cc', background: 'transparent', color: '#8a8070', fontSize: '0.75rem', cursor: 'pointer', fontWeight: 500, transition: 'opacity 0.15s' }}>✗ Cancel</button>
                          </div>}
                          {msg.done === 'confirmed' && <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginTop: '0.6rem', paddingTop: '0.5rem', borderTop: theme === 'dark' ? '1px solid #333' : '1px solid #e8e2d9', fontSize: '0.75rem', color: '#4a6741', fontWeight: 500 }}><span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '1rem', height: '1rem', borderRadius: '50%', background: '#4a6741', color: 'white', fontSize: '0.6rem' }}>✓</span> Action completed</div>}
                          {msg.done === 'cancelled' && <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginTop: '0.6rem', paddingTop: '0.5rem', borderTop: theme === 'dark' ? '1px solid #333' : '1px solid #e8e2d9', fontSize: '0.75rem', color: '#8a8070' }}>Cancelled</div>}
                          {msg.done === 'error' && <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginTop: '0.6rem', paddingTop: '0.5rem', borderTop: theme === 'dark' ? '1px solid #333' : '1px solid #e8e2d9', fontSize: '0.75rem', color: '#b85c38' }}>⚠ Error — try again</div>}
                        </div> : msg.role === 'assistant' ? renderMarkdown(msg.content) : msg.content}
                    </div>
                  </div>
                ))}
                {aiLoading && (
                  <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
                    <div style={{ padding: '0.6rem 0.85rem', borderRadius: '12px 12px 12px 2px', background: theme === 'dark' ? '#2a2825' : '#f4f0e8', fontSize: '0.82rem', color: '#8a8070' }}>Thinking...</div>
                  </div>
                )}
              </div>
              {/* Input */}
              <div style={{ padding: '0.75rem', borderTop: '1px solid #f0ece0', display: 'flex', gap: '0.5rem' }}>
                <input
                  value={aiInput}
                  onChange={e => setAiInput(e.target.value)}
                  onKeyDown={async e => {
                    if (e.key === 'Enter' && aiInput.trim() && !aiLoading) {
                      const userMsg = { role: 'user', content: aiInput.trim() }
                      const newMessages = [...aiMessages, userMsg]
                      setAiMessages(newMessages)
                      setAiInput('')
                      setAiLoading(true)
                      try {
                        const context = {
                          financials: data.map(s => s.company + ': Revenue $' + getMetric(s.report, 'Total Income').toLocaleString() + ', Expenses $' + getMetric(s.report, 'Total Expenses').toLocaleString() + ', Net $' + getMetric(s.report, 'Net Income').toLocaleString()).join(' | '),
                          projects: tasks.slice(0, 30).map(t => t.name + ' (' + t.company + ') - ' + t.status + (t.dueDate ? ' due ' + t.dueDate : '')).join(', '),
                          tasks: lightTasks.slice(0, 20).map(t => t.name + ' - ' + t.status + (t.assignedTo ? ' assigned to ' + t.assignedTo : '') + (t.dueDate ? ' due ' + t.dueDate : '')).join(', '),
                          team: employees.map(e => e.name + ' (' + e.role + ', ' + e.company + ')').join(', '),
                          notes: Object.entries(notes).map(([co, ns]) => co + ': ' + (ns || []).map(n => n.title).join(', ')).join(' | '),
                          calendar: calendarEvents.map(e => e.title + ' on ' + e.date + (e.company ? ' (' + e.company + ')' : '')).join(', '),
                        }
                        const apiMessages = newMessages.filter(m => m.role === 'user' || (m.role === 'assistant' && newMessages.indexOf(m) > 0)).map(m => ({ role: m.role, content: m.content }))
                        const res = await fetch('/api/ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: apiMessages, context, userId: currentUser?.id }) })
                        const d = await res.json()
                        setAiMessages(prev => {
                          let content = d.reply
                          let actionData = d.action || null
                          if (!actionData) {
                            const am = content.match(/\[ACTION:(\w+):(\{.*\})\]/)
                            if (am) { try { actionData = { type: am[1], data: JSON.parse(am[2]) }; content = content.replace(am[0], '').trim() } catch(e) {} }
                          }
                          const msgs = [...prev, { role: 'assistant', content }]
                          if (actionData) msgs.push({ role: 'action', actionType: actionData.type, actionData: actionData.data })
                          return msgs
                        })
                      } catch(err) {
                        setAiMessages(prev => [...prev, { role: 'assistant', content: 'Sorry, I ran into an error. Please try again.' }])
                      }
                      setAiLoading(false)
                    }
                  }}
                  placeholder="Ask Nora anything..."
                  style={{ flex: 1, padding: '0.5rem 0.75rem', borderRadius: '8px', border: theme === 'dark' ? '1px solid #333' : '1px solid #e0d8cc', fontSize: '0.82rem', outline: 'none', fontFamily: 'inherit', color: '#1a1814' }}
                />
                <button onClick={function() {
                  if (isListening) {
                    window._noraRecognition && window._noraRecognition.stop()
                    setIsListening(false)
                    return
                  }
                  var SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
                  if (!SpeechRecognition) { alert('Speech recognition not supported in this browser'); return }
                  var recognition = new SpeechRecognition()
                  window._noraRecognition = recognition
                  recognition.continuous = false
                  recognition.interimResults = true
                  recognition.lang = 'en-US'
                  recognition.onresult = function(event) {
                    var transcript = ''
                    for (var i = 0; i < event.results.length; i++) {
                      transcript += event.results[i][0].transcript
                    }
                    setAiInput(transcript)
                  }
                  recognition.onend = function() { setIsListening(false) }
                  recognition.onerror = function() { setIsListening(false) }
                  recognition.start()
                  setIsListening(true)
                }} style={{ background: isListening ? '#b85c38' : 'none', border: isListening ? 'none' : '1px solid #e0d8cc', borderRadius: '8px', cursor: 'pointer', padding: '0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="5.5" y="1" width="5" height="9" rx="2.5" fill={isListening ? '#fff' : '#8a8070'}/><path d="M3 7.5C3 10.26 5.24 12.5 8 12.5C10.76 12.5 13 10.26 13 7.5" stroke={isListening ? '#fff' : '#8a8070'} strokeWidth="1.5" strokeLinecap="round"/><line x1="8" y1="12.5" x2="8" y2="15" stroke={isListening ? '#fff' : '#8a8070'} strokeWidth="1.5" strokeLinecap="round"/></svg>
                </button>
                <button onClick={async () => {
                  if (!aiInput.trim() || aiLoading) return
                  const userMsg = { role: 'user', content: aiInput.trim() }
                  const newMessages = [...aiMessages, userMsg]
                  setAiMessages(newMessages)
                  setAiInput('')
                  setAiLoading(true)
                  try {
                    const context = {
                      financials: data.map(s => s.company + ': Revenue $' + getMetric(s.report, 'Total Income').toLocaleString() + ', Expenses $' + getMetric(s.report, 'Total Expenses').toLocaleString() + ', Net $' + getMetric(s.report, 'Net Income').toLocaleString()).join(' | '),
                      projects: tasks.slice(0, 30).map(t => t.name + ' (' + t.company + ') - ' + t.status + (t.dueDate ? ' due ' + t.dueDate : '')).join(', '),
                      tasks: lightTasks.slice(0, 20).map(t => t.name + ' - ' + t.status + (t.assignedTo ? ' assigned to ' + t.assignedTo : '') + (t.dueDate ? ' due ' + t.dueDate : '')).join(', '),
                      team: employees.map(e => e.name + ' (' + e.role + ', ' + e.company + ')').join(', '),
                      notes: Object.entries(notes).map(([co, ns]) => co + ': ' + (ns || []).map(n => n.title).join(', ')).join(' | '),
                      calendar: calendarEvents.map(e => e.title + ' on ' + e.date + (e.company ? ' (' + e.company + ')' : '')).join(', '),
                    }
                    const apiMessages = newMessages.filter(m => m.role === 'user' || (m.role === 'assistant' && newMessages.indexOf(m) > 0)).map(m => ({ role: m.role, content: m.content }))
                    const res = await fetch('/api/ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: apiMessages, context, userId: currentUser?.id }) })
                    const d = await res.json()
                    setAiMessages(prev => {
                          let content = d.reply
                          let actionData = d.action || null
                          if (!actionData) {
                            const am = content.match(/\[ACTION:(\w+):(\{.*\})\]/)
                            if (am) { try { actionData = { type: am[1], data: JSON.parse(am[2]) }; content = content.replace(am[0], '').trim() } catch(e) {} }
                          }
                          const msgs = [...prev, { role: 'assistant', content }]
                          if (actionData) msgs.push({ role: 'action', actionType: actionData.type, actionData: actionData.data })
                          return msgs
                        })
                  } catch(err) {
                    setAiMessages(prev => [...prev, { role: 'assistant', content: 'Sorry, I ran into an error. Please try again.' }])
                  }
                  setAiLoading(false)
                }} style={{ padding: '0.5rem 0.75rem', borderRadius: '8px', border: 'none', background: '#0f0e0d', color: 'white', cursor: 'pointer', fontSize: '0.82rem', fontWeight: '500', opacity: aiLoading ? 0.5 : 1 }}>↑</button>
              </div>
            </div>
          )}
          {/* Bubble button */}
          <button onClick={() => setAiOpen(!aiOpen)} style={{ width: '52px', height: '52px', borderRadius: '50%', background: '#0f0e0d', border: '2px solid #c9a84c', color: '#c9a84c', fontSize: '1.3rem', cursor: 'pointer', boxShadow: '0 4px 16px rgba(0,0,0,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'transform 0.2s', fontWeight: '700', fontFamily: "'DM Serif Display', serif" }}>
            {aiOpen ? '✕' : 'N'}
          </button>
        </div>
      )}

      {confirmDelete && (
        <div style={{ position: 'fixed', inset: 0, background: theme === 'dark' ? 'rgba(0,0,0,0.7)' : 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', borderRadius: '8px', padding: '1.75rem', width: '400px', maxWidth: '90vw' }}>
            <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1rem' }}>Delete Task?</h3>
            <p style={{ color: '#8a8070', fontSize: '0.85rem', marginBottom: '1.5rem' }}>
              "{confirmDelete.name}" will be permanently removed from the spreadsheet. This cannot be undone.
            </p>
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
              <button onClick={() => setConfirmDelete(null)} style={{ padding: '0.5rem 1rem', borderRadius: '4px', border: '1px solid #e0d8cc', background: theme === 'dark' ? '#1e1e1e' : 'white', cursor: 'pointer', fontSize: '0.85rem' }}>Cancel</button>
              <button onClick={() => handleDelete(confirmDelete)} style={{ padding: '0.5rem 1.25rem', borderRadius: '4px', border: 'none', background: '#b85c38', color: 'white', cursor: 'pointer', fontSize: '0.85rem', fontWeight: '500' }}>Delete</button>
            </div>
          </div>
        </div>
      )}

      {reportModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div style={{ background: theme === 'dark' ? '#1e1e1e' : 'white', borderRadius: '8px', width: '700px', maxWidth: '100%', maxHeight: '85vh', display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1.25rem 1.5rem', borderBottom: theme === 'dark' ? '1px solid #333' : '1px solid #e0d8cc' }}>
              <div>
                <div style={{ fontWeight: '600', fontSize: '1rem' }}>{reportData ? reportData.title : '...'}</div>
                <div style={{ fontSize: '0.75rem', color: '#8a8070' }}>{reportData ? reportData.company : ''} · {selectedYear}</div>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                {reportData && <button onClick={exportReportPDF} style={{ padding: '0.3rem 0.6rem', borderRadius: '4px', border: '1px solid #e0d8cc', background: theme === 'dark' ? '#1e1e1e' : 'white', fontSize: '0.75rem', cursor: 'pointer', color: theme === 'dark' ? '#d4cfc6' : '#3a3530', display: 'flex', alignItems: 'center', gap: '0.35rem' }}><svg width="15" height="15" viewBox="0 0 16 16" fill="none" style={{display:"block",flexShrink:0}}><rect x="2" y="1" width="9" height="12" rx="1.5" fill="#6b6560" opacity="0.7"/><rect x="4" y="1" width="9" height="12" rx="1.5" fill="#6b6560"/><rect x="9" y="1" width="4" height="4" rx="0" fill="#3a3530" opacity="0.4"/><rect x="6" y="7" width="5" height="1" rx="0.5" fill="#f4f0e8" opacity="0.9"/><rect x="6" y="9.5" width="3" height="1" rx="0.5" fill="#f4f0e8" opacity="0.6"/><circle cx="12" cy="12" r="3.5" fill="#c9a84c"/><path d="M12 10.5 L12 13.5 M10.5 12 L13.5 12" stroke="#0f0e0d" strokeWidth="1.2" strokeLinecap="round"/></svg></button>}
                <button onClick={() => { setReportModal(null); setReportData(null) }} style={{ background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer', color: '#8a8070' }}>X</button>
              </div>
            </div>
            <div style={{ overflowY: 'auto', padding: '1rem 1.5rem' }}>
              {loadingReport && <p style={{ color: '#8a8070', textAlign: 'center', padding: '2rem' }}>Loading report...</p>}
              {reportData && reportData.rows && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.1rem' }}>
                  {reportData.rows.map((row, i) => (
                    <div key={i} style={{
                      display: 'flex', justifyContent: 'space-between', padding: '0.3rem 0.5rem',
                      paddingLeft: (0.5 + (row.depth || 0) * 1.25) + 'rem',
                      borderRadius: '3px',
                      background: row.isHeader ? '#f5f1ea' : row.isTotal ? '#f0ece0' : 'transparent',
                      fontWeight: row.isTotal || row.isHeader ? '600' : '400',
                      fontSize: row.isHeader ? '0.7rem' : '0.82rem',
                      textTransform: row.isHeader ? 'uppercase' : 'none',
                      letterSpacing: row.isHeader ? '0.06em' : 'normal',
                      borderTop: row.isTotal ? '1px solid #e0d8cc' : 'none',
                      gap: '1rem',
                    }}>
                      <span style={{ color: row.isHeader ? '#8a8070' : '#0f0e0d', flex: 1 }}>{row.label}</span>
                      {row.isAging && row.isTotal && (
                        <div style={{ display: 'flex', gap: '1rem', fontSize: '0.78rem', fontWeight: '600', borderTop: '2px solid #0f0e0d', paddingTop: '0.3rem' }}>
                          <span style={{ color: '#4a6741', minWidth: '70px', textAlign: 'right' }}>${row.current.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          <span style={{ color: '#9a6a20', minWidth: '70px', textAlign: 'right' }}>${row.over30.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          <span style={{ color: '#b85c38', minWidth: '70px', textAlign: 'right' }}>${row.over60.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          <span style={{ color: '#b85c38', minWidth: '70px', textAlign: 'right' }}>${row.over90.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          <span style={{ color: '#8b0000', minWidth: '70px', textAlign: 'right' }}>${row.over91.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          <span style={{ color: theme === 'dark' ? '#e8e2d9' : '#0f0e0d', minWidth: '70px', textAlign: 'right' }}>${row.value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        </div>
                      )}
                      {row.isAging && !row.colHeaders && !row.isTotal && (
                        <div style={{ display: 'flex', gap: '1rem', fontSize: '0.78rem' }}>
                          <span style={{ color: '#4a6741', minWidth: '70px', textAlign: 'right' }}>{row.current > 0 ? '$' + row.current.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '-'}</span>
                          <span style={{ color: row.over30 > 0 ? '#9a6a20' : '#ccc', minWidth: '70px', textAlign: 'right' }}>{row.over30 > 0 ? '$' + row.over30.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '-'}</span>
                          <span style={{ color: row.over60 > 0 ? '#b85c38' : '#ccc', minWidth: '70px', textAlign: 'right' }}>{row.over60 > 0 ? '$' + row.over60.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '-'}</span>
                          <span style={{ color: row.over90 > 0 ? '#b85c38' : '#ccc', minWidth: '70px', textAlign: 'right' }}>{row.over90 > 0 ? '$' + row.over90.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '-'}</span>
                          <span style={{ color: row.over91 > 0 ? '#8b0000' : '#ccc', minWidth: '70px', textAlign: 'right' }}>{row.over91 > 0 ? '$' + row.over91.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '-'}</span>
                          <span style={{ color: theme === 'dark' ? '#e8e2d9' : '#0f0e0d', fontWeight: '600', minWidth: '70px', textAlign: 'right' }}>${row.value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        </div>
                      )}
                      {row.isAging && row.colHeaders && (
                        <div style={{ display: 'flex', gap: '1rem', fontSize: '0.68rem', color: '#8a8070', fontWeight: '600' }}>
                          <span style={{ minWidth: '70px', textAlign: 'right' }}>Current</span>
                          <span style={{ minWidth: '70px', textAlign: 'right' }}>1-30</span>
                          <span style={{ minWidth: '70px', textAlign: 'right' }}>31-60</span>
                          <span style={{ minWidth: '70px', textAlign: 'right' }}>61-90</span>
                          <span style={{ minWidth: '70px', textAlign: 'right' }}>91+</span>
                          <span style={{ minWidth: '70px', textAlign: 'right' }}>Total</span>
                        </div>
                      )}
                      {!row.isAging && row.value !== null && <span style={{ color: row.value < 0 ? '#b85c38' : '#0f0e0d', fontVariantNumeric: 'tabular-nums' }}>{row.value < 0 ? '-$' : '$'}{Math.abs(row.value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {isMobile && (
        <>
          {/* Mobile top bar */}
          <div style={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 60, background: '#0f0e0d', height: '52px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 1rem', boxShadow: '0 2px 12px rgba(0,0,0,0.2)' }}>
            <button onClick={() => setMobileMenuOpen(true)} style={{ background: 'none', border: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '5px', cursor: 'pointer', padding: '0.5rem' }}>
              <span style={{ width: '18px', height: '2px', background: theme === 'dark' ? '#2a2825' : '#f4f0e8', borderRadius: '2px', display: 'block' }} />
              <span style={{ width: '18px', height: '2px', background: theme === 'dark' ? '#2a2825' : '#f4f0e8', borderRadius: '2px', display: 'block' }} />
              <span style={{ width: '18px', height: '2px', background: theme === 'dark' ? '#2a2825' : '#f4f0e8', borderRadius: '2px', display: 'block' }} />
            </button>
            <span style={{ color: 'white', fontSize: '1rem', fontWeight: '600', letterSpacing: '0.02em' }}>Nectera Holdings</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              <button onClick={() => { setPage('messages'); setDrilldown(null) }} style={{ position: 'relative', background: 'none', border: 'none', cursor: 'pointer', padding: '0.5rem', display: 'flex', alignItems: 'center' }}>
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none"><rect x="1" y="2" width="16" height="11" rx="2.5" fill="#f5f1ea" opacity="0.8"/><path d="M4 14 L3 17 L8 14" fill="#f5f1ea" opacity="0.5"/><rect x="4" y="6" width="5" height="1.5" rx="0.75" fill="#0f0e0d" opacity="0.5"/><rect x="4" y="9" width="8" height="1.5" rx="0.75" fill="#0f0e0d" opacity="0.3"/></svg>
                {unreadMessages > 0 && <span style={{ position: 'absolute', top: '2px', right: '2px', background: '#b85c38', color: 'white', borderRadius: '50%', width: '14px', height: '14px', fontSize: '0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '600' }}>{unreadMessages}</span>}
              </button>
              <button onClick={() => setShowNotifications(!showNotifications)} style={{ position: 'relative', background: 'none', border: 'none', cursor: 'pointer', padding: '0.5rem', display: 'flex', alignItems: 'center' }}>
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M9 1.5 C6 1.5 4 3.5 4 6.5 L4 10 L2.5 12 L15.5 12 L14 10 L14 6.5 C14 3.5 12 1.5 9 1.5Z" fill="#f5f1ea" opacity="0.8"/><path d="M4 10 L2.5 12 L15.5 12 L14 10Z" fill="#f5f1ea" opacity="0.5"/><rect x="7" y="12" width="4" height="2.5" rx="1.25" fill="#f5f1ea" opacity="0.6"/><circle cx="13.5" cy="4.5" r="2.5" fill="#c9a84c"/></svg>
                {(notifications.length + taskNotifications.length + notesNotifications.length) > 0 && <span style={{ position: 'absolute', top: '2px', right: '2px', background: '#b85c38', color: 'white', borderRadius: '50%', width: '14px', height: '14px', fontSize: '0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '600' }}>{notifications.length + taskNotifications.length + notesNotifications.length}</span>}
              </button>
            </div>
          </div>

          {/* Menu overlay */}
          {mobileMenuOpen && (
            <div style={{ position: 'fixed', inset: 0, zIndex: 70, display: 'flex' }}>
              <div style={{ width: '75vw', maxWidth: '300px', background: '#0f0e0d', height: '100%', padding: '2rem 1.5rem', display: 'flex', flexDirection: 'column', boxShadow: '4px 0 24px rgba(0,0,0,0.3)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                  <h2 style={{ color: 'white', fontSize: '1.1rem', margin: 0 }}>Nectera Holdings</h2>
                  <button onClick={() => setMobileMenuOpen(false)} style={{ background: 'none', border: 'none', color: '#8a8070', fontSize: '1.3rem', cursor: 'pointer', padding: 0 }}>✕</button>
                </div>
                <nav style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', flex: 1 }}>
                  {navItems.map(item => (
                    <button key={item.id} onClick={() => { setPage(item.id); setDrilldown(null); setMobileMenuOpen(false) }} style={{ background: page === item.id && !drilldown ? 'rgba(201,168,76,0.15)' : 'none', color: page === item.id && !drilldown ? '#c9a84c' : '#f5f1ea', border: 'none', borderRadius: '8px', padding: '0.75rem 1rem', textAlign: 'left', cursor: 'pointer', fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <NavIcon id={item.id} active={page === item.id && !drilldown} />
                      {item.label}

                    </button>
                  ))}
                </nav>
                {currentUser && (
                  <div style={{ borderTop: '1px solid #2a2825', paddingTop: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: '#c9a84c', color: theme === 'dark' ? '#e8e2d9' : '#0f0e0d', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.6rem', fontWeight: '700' }}>{currentUser.name.split(' ').map(n => n[0]).join('').slice(0,2).toUpperCase()}</div>
                    <span style={{ color: '#c9c5be', fontSize: '0.8rem', flex: 1 }}>{currentUser.name}</span>
                    <button onClick={() => { handleLogout(); setMobileMenuOpen(false) }} style={{ background: 'none', border: '1px solid #3a3530', borderRadius: '4px', color: '#8a8070', fontSize: '0.65rem', cursor: 'pointer', padding: '0.2rem 0.5rem' }}>Sign out</button>
                  </div>
                )}
              </div>
              <div onClick={() => setMobileMenuOpen(false)} style={{ flex: 1, background: theme === 'dark' ? 'rgba(0,0,0,0.7)' : 'rgba(0,0,0,0.5)' }} />
            </div>
          )}
        </>
      )}
        </div>
      </div>
  )
}

