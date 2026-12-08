import { useState, useEffect } from 'react';
import { io } from 'socket.io-client';
import Auth from './components/Auth';
import ChatList from './components/ChatList';
import Chat from './components/Chat';
import AdminPanel from './components/AdminPanel';

const API = 'https://ruus.onrender.com/';

export default function App() {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('russ_token'));
  const [socket, setSocket] = useState(null);
  const [activeChat, setActiveChat] = useState(null);
  const [chats, setChats] = useState([]);
  const [onlineUsers, setOnlineUsers] = useState(new Set());
  const [showAdmin, setShowAdmin] = useState(false);

  useEffect(() => {
    if (token && !user) {
      fetch(`${API}/api/me`, { headers: { Authorization: `Bearer ${token}` } })
        .then(r => r.ok ? r.json() : Promise.reject())
        .then(setUser)
        .catch(() => { localStorage.removeItem('russ_token'); setToken(null); });
    }
  }, [token, user]);

  const loadChats = async () => {
    if (!token) return;
    const res = await fetch(`${API}/api/chats`, { headers: { Authorization: `Bearer ${token}` } });
    if (res.ok) setChats(await res.json());
  };

  useEffect(() => {
    if (!token || !user) return;
    const s = io(API, { auth: { token } });
    setSocket(s);
    s.on('user_status', ({ userId, online }) => {
      setOnlineUsers(prev => {
        const n = new Set(prev);
        online ? n.add(userId) : n.delete(userId);
        return n;
      });
    });
    s.on('new_message', () => loadChats());
    return () => s.disconnect();
  }, [token, user]);

  useEffect(() => {
    if (!user) return;
    loadChats();
    const t = setInterval(loadChats, 5000);
    return () => clearInterval(t);
  }, [user, token]);

  const handleLogin = (data) => {
    localStorage.setItem('russ_token', data.token);
    setToken(data.token);
    setUser(data.user);
  };
  const handleLogout = () => {
    localStorage.removeItem('russ_token');
    setToken(null); setUser(null); socket?.disconnect(); setActiveChat(null);
  };

  if (!user) return <Auth onLogin={handleLogin} api={API} />;

  return (
    <div className="app">
      <div className={`sidebar ${activeChat ? 'mobile-hidden' : ''}`}>
        <ChatList user={user} chats={chats} activeChat={activeChat}
          onSelectChat={setActiveChat} onLogout={handleLogout}
          token={token} api={API} onlineUsers={onlineUsers} 
          onOpenAdmin={() => setShowAdmin(true)} />
      </div>
      <div className={`chat-area ${!activeChat ? 'mobile-hidden' : ''}`}>
        {activeChat ? (
          <Chat key={activeChat.id} user={user} otherUser={activeChat}
            socket={socket} token={token} api={API}
            onBack={() => setActiveChat(null)} online={onlineUsers.has(activeChat.id)} />
        ) : (
          <div className="empty-chat">
            <div className="empty-icon">💬</div>
            <h2>Russ</h2>
            <p>Выберите чат, чтобы начать общение</p>
          </div>
        )}
      </div>
      {showAdmin && <AdminPanel api={API} token={token} onClose={() => setShowAdmin(false)} />}
    </div>
  );
}