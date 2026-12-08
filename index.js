const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('./database');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

const JWT_SECRET = 'russ-super-secret-key-change-me';
const onlineUsers = new Map();

app.use(cors());
app.use(express.json());

// ===== АВТО-СОЗДАНИЕ ВЛАДЕЛЬЦА (РУСЛАНА) =====
setTimeout(async () => {
  db.get(`SELECT * FROM users WHERE username = 'Ruslan'`, async (err, row) => {
    if (!row) {
      const hash = await bcrypt.hash('qwert156', 10);
      db.run(`INSERT INTO users (username, password, display_name, role, badge, avatar_color) VALUES (?, ?, ?, ?, ?, ?)`,
        ['Ruslan', hash, 'Руслан', 'owner', '👑 Владелец', '#e17076']);
      console.log('✅ Главный аккаунт Руслан создан!');
    }
  });
}, 1000);

// ===== ПОСРЕДНИКИ (ПРОВЕРКА ТОКЕНОВ И ПРАВ) =====
const authMiddleware = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'No token' });
  try {
    req.userId = jwt.verify(token, JWT_SECRET).userId;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
};

const adminMiddleware = (req, res, next) => {
  db.get(`SELECT role FROM users WHERE id = ?`, [req.userId], (err, user) => {
    if (user && (user.role === 'owner' || user.role === 'admin')) next();
    else res.status(403).json({ error: 'Доступ запрещен' });
  });
};

// ===== АВТОРИЗАЦИЯ =====
app.post('/api/register', async (req, res) => {
  const { username, password, displayName } = req.body;
  if (!username || !password || !displayName) return res.status(400).json({ error: 'Заполните все поля' });
  const hash = await bcrypt.hash(password, 10);
  const colors = ['#3390ec', '#e17076', '#7bc862', '#e5ca77', '#65aadd', '#a695e7'];
  const color = colors[Math.floor(Math.random() * colors.length)];
  
  db.run(`INSERT INTO users (username, password, display_name, avatar_color) VALUES (?, ?, ?, ?)`,
    [username, hash, displayName, color], function (err) {
      if (err) return res.status(400).json({ error: 'Логин уже занят' });
      const token = jwt.sign({ userId: this.lastID }, JWT_SECRET, { expiresIn: '30d' });
      res.json({ token, user: { id: this.lastID, username, displayName, avatarColor: color, role: 'user', badge: '', is_banned: 0 } });
    });
});

app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  db.get(`SELECT * FROM users WHERE username = ?`, [username], async (err, user) => {
    if (err || !user) return res.status(400).json({ error: 'Неверный логин или пароль' });
    
    // Проверка бана при входе
    if (user.is_banned === 1) {
      if (user.ban_until && new Date(user.ban_until) < new Date()) {
        db.run(`UPDATE users SET is_banned = 0, ban_reason = '', ban_until = NULL WHERE id = ?`, [user.id]);
      } else {
        return res.status(403).json({ error: `Вы забанены. Причина: ${user.ban_reason}. До: ${user.ban_until ? new Date(user.ban_until).toLocaleDateString() : 'навсегда'}` });
      }
    }

    const ok = await bcrypt.compare(password, user.password);
    if (!ok) return res.status(400).json({ error: 'Неверный логин или пароль' });
    
    const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '30d' });
    res.json({ token, user: { id: user.id, username: user.username, displayName: user.display_name, avatarColor: user.avatar_color, role: user.role, badge: user.badge, is_banned: user.is_banned } });
  });
});

app.get('/api/me', authMiddleware, (req, res) => {
  db.get(`SELECT id, username, display_name, avatar_color, role, badge, is_banned FROM users WHERE id = ?`,
    [req.userId], (err, user) => {
      if (err || !user) return res.status(404).json({ error: 'Not found' });
      res.json({ id: user.id, username: user.username, displayName: user.display_name, avatarColor: user.avatar_color, role: user.role, badge: user.badge, is_banned: user.is_banned });
    });
});

// ===== API ДЛЯ АДМИН-ПАНЕЛИ =====
app.get('/api/admin/users', authMiddleware, adminMiddleware, (req, res) => {
  db.all(`SELECT id, username, display_name, role, badge, is_banned, ban_reason, ban_until FROM users ORDER BY id ASC`, [], (err, users) => {
    res.json(users);
  });
});

app.post('/api/admin/ban', authMiddleware, adminMiddleware, (req, res) => {
  const { targetId, reason, days } = req.body;
  const until = days > 0 ? new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString() : null;
  db.run(`UPDATE users SET is_banned = 1, ban_reason = ?, ban_until = ? WHERE id = ? AND role != 'owner'`, [reason, until, targetId]);
  res.json({ success: true });
});

app.post('/api/admin/unban', authMiddleware, adminMiddleware, (req, res) => {
  const { targetId } = req.body;
  db.run(`UPDATE users SET is_banned = 0, ban_reason = '', ban_until = NULL WHERE id = ?`, [targetId]);
  res.json({ success: true });
});

app.post('/api/admin/badge', authMiddleware, adminMiddleware, (req, res) => {
  const { targetId, badge } = req.body;
  db.run(`UPDATE users SET badge = ? WHERE id = ?`, [badge, targetId]);
  res.json({ success: true });
});

// ===== ПОИСК И ЧАТЫ =====
app.get('/api/users/search', authMiddleware, (req, res) => {
  const q = req.query.q || '';
  db.all(`SELECT id, username, display_name, avatar_color, badge FROM users WHERE username LIKE ? AND id != ? LIMIT 20`,
    [`%${q}%`, req.userId], (err, users) => {
      res.json(users.map(u => ({ id: u.id, username: u.username, displayName: u.display_name, avatarColor: u.avatar_color, online: onlineUsers.has(u.id), badge: u.badge })));
    });
});

app.get('/api/chats', authMiddleware, (req, res) => {
  db.all(`SELECT DISTINCT CASE WHEN sender_id = ? THEN receiver_id ELSE sender_id END as other_id
          FROM messages WHERE sender_id = ? OR receiver_id = ?`,
    [req.userId, req.userId, req.userId], (err, rows) => {
      if (err || rows.length === 0) return res.json([]);
      const ids = rows.map(r => r.other_id);
      const ph = ids.map(() => '?').join(',');
      db.all(`SELECT id, username, display_name, avatar_color, badge FROM users WHERE id IN (${ph})`, ids, (e2, users) => {
        let pending = users.length;
        const result = [];
        if (!pending) return res.json([]);
        users.forEach(user => {
          db.get(`SELECT content, created_at FROM messages WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?) ORDER BY created_at DESC LIMIT 1`,
            [req.userId, user.id, user.id, req.userId], (e3, last) => {
              db.get(`SELECT COUNT(*) as cnt FROM messages WHERE sender_id = ? AND receiver_id = ? AND read = 0`,
                [user.id, req.userId], (e4, unread) => {
                  result.push({ id: user.id, username: user.username, displayName: user.display_name, avatarColor: user.avatar_color, online: onlineUsers.has(user.id), lastMessage: last?.content || '', lastTime: last?.created_at || null, unread: unread?.cnt || 0, badge: user.badge });
                  if (--pending === 0) {
                    result.sort((a, b) => new Date(b.lastTime || 0) - new Date(a.lastTime || 0));
                    res.json(result);
                  }
                });
            });
        });
      });
    });
});

app.get('/api/messages/:userId', authMiddleware, (req, res) => {
  const other = parseInt(req.params.userId);
  db.all(`SELECT m.*, u.display_name FROM messages m JOIN users u ON u.id = m.sender_id WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?) ORDER BY m.created_at ASC LIMIT 500`,
    [req.userId, other, other, req.userId], (err, msgs) => {
      res.json(msgs.map(m => ({ id: m.id, senderId: m.sender_id, receiverId: m.receiver_id, content: m.content, read: m.read, createdAt: m.created_at })));
    });
  db.run(`UPDATE messages SET read = 1 WHERE sender_id = ? AND receiver_id = ?`, [other, req.userId]);
});

// ===== WEBSOCKETS =====
io.use((socket, next) => {
  try {
    socket.userId = jwt.verify(socket.handshake.auth.token, JWT_SECRET).userId;
    next();
  } catch { next(new Error('Invalid token')); }
});

io.on('connection', (socket) => {
  const uid = socket.userId;
  onlineUsers.set(uid, socket.id);
  socket.join(`user_${uid}`);
  io.emit('user_status', { userId: uid, online: true });

  socket.on('send_message', ({ receiverId, content }, cb) => {
    if (!content?.trim() || !receiverId) return;
    db.get(`SELECT is_banned FROM users WHERE id = ?`, [uid], (err, user) => {
      if (user.is_banned) return cb?.({ error: 'Вы забанены' });
      db.run(`INSERT INTO messages (sender_id, receiver_id, content) VALUES (?, ?, ?)`, [uid, receiverId, content.trim()], function (err) {
        if (err) return cb?.({ error: err.message });
        const msg = { id: this.lastID, senderId: uid, receiverId, content: content.trim(), read: 0, createdAt: new Date().toISOString() };
        io.to(`user_${receiverId}`).emit('new_message', msg);
        socket.emit('message_sent', msg);
        cb?.({ success: true, message: msg });
      });
    });
  });

  socket.on('typing', ({ receiverId }) => io.to(`user_${receiverId}`).emit('user_typing', { userId: uid }));
  socket.on('stop_typing', ({ receiverId }) => io.to(`user_${receiverId}`).emit('user_stop_typing', { userId: uid }));
  socket.on('mark_read', ({ senderId }) => {
    db.run(`UPDATE messages SET read = 1 WHERE sender_id = ? AND receiver_id = ?`, [senderId, uid]);
    io.to(`user_${senderId}`).emit('messages_read', { by: uid });
  });
  socket.on('disconnect', () => {
    onlineUsers.delete(uid);
    io.emit('user_status', { userId: uid, online: false });
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => console.log(`🚀 Russ server on port ${PORT}`));