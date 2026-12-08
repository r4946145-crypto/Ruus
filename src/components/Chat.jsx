import { useState, useEffect, useRef } from 'react';

export default function Chat({ user, otherUser, socket, token, api, onBack, online }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(false);
  const bottom = useRef(null);
  const timer = useRef(null);

  useEffect(() => { load(); }, [otherUser.id]);

  useEffect(() => {
    if (!socket) return;
    const onNew = (msg) => {
      if ((msg.senderId === otherUser.id && msg.receiverId === user.id) ||
          (msg.senderId === user.id && msg.receiverId === otherUser.id)) {
        setMessages(prev => prev.some(m => m.id === msg.id) ? prev : [...prev, msg]);
      }
    };
    const onTyping = ({ userId }) => {
      if (userId === otherUser.id) {
        setTyping(true);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setTyping(false), 2000);
      }
    };
    const onStop = ({ userId }) => { if (userId === otherUser.id) setTyping(false); };
    socket.on('new_message', onNew);
    socket.on('message_sent', onNew);
    socket.on('user_typing', onTyping);
    socket.on('user_stop_typing', onStop);
    return () => {
      socket.off('new_message', onNew);
      socket.off('message_sent', onNew);
      socket.off('user_typing', onTyping);
      socket.off('user_stop_typing', onStop);
    };
  }, [socket, otherUser.id, user.id]);

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, typing]);

  const load = async () => {
    const res = await fetch(`${api}/api/messages/${otherUser.id}`, { headers: { Authorization: `Bearer ${token}` } });
    if (res.ok) setMessages(await res.json());
    socket?.emit('mark_read', { senderId: otherUser.id });
  };

  const send = (e) => {
    e.preventDefault();
    if (!text.trim() || !socket) return;
    socket.emit('send_message', { receiverId: otherUser.id, content: text.trim() });
    socket.emit('stop_typing', { receiverId: otherUser.id });
    setText('');
  };

  const onInput = (e) => {
    setText(e.target.value);
    if (!socket) return;
    socket.emit('typing', { receiverId: otherUser.id });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => socket.emit('stop_typing', { receiverId: otherUser.id }), 1500);
  };

  return (
    <div className="chat">
      <div className="chat-header">
        <button className="icon-btn back-btn" onClick={onBack}>←</button>
        <div className="avatar-wrapper">
          <div className="avatar" style={{ background: otherUser.avatarColor }}>{otherUser.displayName[0].toUpperCase()}</div>
          {online && <div className="online-dot" />}
        </div>
        <div className="chat-header-info">
          <div className="chat-header-name">{otherUser.displayName}</div>
          <div className="chat-header-status">{typing ? 'печатает...' : online ? 'в сети' : 'был(а) недавно'}</div>
        </div>
      </div>
      <div className="messages">
        {messages.map(m => {
          const own = m.senderId === user.id;
          return (
            <div key={m.id} className={`message-row ${own ? 'own' : 'other'}`}>
              <div className={`message ${own ? 'own' : 'other'}`}>
                <div className="message-text">{m.content}</div>
                <div className="message-meta">
                  {new Date(m.createdAt).toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' })}
                  {own && <span className="check">{m.read ? ' ✓✓' : ' ✓'}</span>}
                </div>
              </div>
            </div>
          );
        })}
        {typing && <div className="message-row other"><div className="message other typing"><span className="dot"></span><span className="dot"></span><span className="dot"></span></div></div>}
        <div ref={bottom} />
      </div>
      <form className="composer" onSubmit={send}>
        <input value={text} onChange={onInput} placeholder="Написать сообщение..." autoFocus />
        <button type="submit" className="send-btn" disabled={!text.trim()}>➤</button>
      </form>
    </div>
  );
}