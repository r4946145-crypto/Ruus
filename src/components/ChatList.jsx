import { useState, useEffect } from 'react';

export default function ChatList({ user, chats, activeChat, onSelectChat, onLogout, token, api, onlineUsers, onOpenAdmin }) {
  const [search, setSearch] = useState('');
  const [results, setResults] = useState([]);
  const [showSearch, setShowSearch] = useState(false);

  useEffect(() => {
    if (search.length < 1) { setResults([]); return; }
    const t = setTimeout(async () => {
      const res = await fetch(`${api}/api/users/search?q=${encodeURIComponent(search)}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) setResults(await res.json());
    }, 300);
    return () => clearTimeout(t);
  }, [search, token, api]);

  const fmt = (d) => {
    if (!d) return '';
    const date = new Date(d);
    const today = new Date();
    return date.toDateString() === today.toDateString()
      ? date.toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' })
      : date.toLocaleDateString('ru', { day: '2-digit', month: '2-digit' });
  };

  const filtered = chats.filter(c =>
    c.displayName.toLowerCase().includes(search.toLowerCase()) ||
    c.username.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="chatlist">
      <div className="chatlist-header">
        <div className="user-badge">
          <div className="avatar" style={{ background: user.avatarColor }}>{user.displayName[0].toUpperCase()}</div>
          <div>
            <div className="user-name">
              {user.displayName} 
              {user.badge && <span style={{fontSize: '12px', marginLeft: '5px', color: 'gold'}}>{user.badge}</span>}
            </div>
            <div className="user-handle">@{user.username}</div>
          </div>
        </div>
        <div style={{ display: 'flex' }}>
          {(user.role === 'owner' || user.role === 'admin') && (
            <button className="icon-btn" onClick={onOpenAdmin} title="Админ-панель" style={{ color: 'gold' }}>👑</button>
          )}
          <button className="icon-btn" onClick={onLogout} title="Выйти">⎋</button>
        </div>
      </div>
      <div className="search-bar">
        <input placeholder="Поиск" value={search}
          onChange={e => { setSearch(e.target.value); setShowSearch(true); }}
          onFocus={() => setShowSearch(true)} />
      </div>
      {showSearch && search && results.length > 0 && (
        <div className="search-results">
          <div className="search-label">Глобальный поиск</div>
          {results.map(u => (
            <div key={u.id} className="chat-item" onClick={() => { setShowSearch(false); setSearch(''); onSelectChat(u); }}>
              <div className="avatar" style={{ background: u.avatarColor }}>{u.displayName[0].toUpperCase()}</div>
              <div className="chat-info">
                <div className="chat-name">{u.displayName} {u.badge && <span style={{fontSize:'12px'}}>{u.badge}</span>}</div>
                <div className="chat-preview">@{u.username}</div>
              </div>
            </div>
          ))}
        </div>
      )}
      <div className="chats">
        {filtered.length === 0 && !search && <div className="no-chats">Найдите пользователя через поиск</div>}
        {filtered.map(chat => (
          <div key={chat.id} className={`chat-item ${activeChat?.id === chat.id ? 'active' : ''}`} onClick={() => onSelectChat(chat)}>
            <div className="avatar-wrapper">
              <div className="avatar" style={{ background: chat.avatarColor }}>{chat.displayName[0].toUpperCase()}</div>
              {onlineUsers.has(chat.id) && <div className="online-dot" />}
            </div>
            <div className="chat-info">
              <div className="chat-name-row">
                <span className="chat-name">{chat.displayName}</span>
                <span className="chat-time">{fmt(chat.lastTime)}</span>
              </div>
              <div className="chat-preview-row">
                <span className="chat-preview">{chat.lastMessage || 'Нет сообщений'}</span>
                {chat.unread > 0 && <span className="unread-badge">{chat.unread}</span>}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}