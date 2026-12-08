import { useState, useEffect } from 'react';

export default function AdminPanel({ api, token, onClose }) {
  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [reason, setReason] = useState('');
  const [days, setDays] = useState(7);
  const [badge, setBadge] = useState('');

  const loadUsers = async () => {
    const res = await fetch(`${api}/api/admin/users`, { headers: { Authorization: `Bearer ${token}` } });
    if (res.ok) setUsers(await res.json());
  };

  useEffect(() => { loadUsers(); }, []);

  const handleBan = async () => {
    if (!selectedUser) return;
    await fetch(`${api}/api/admin/ban`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ targetId: selectedUser.id, reason, days: parseInt(days) })
    });
    setReason(''); setDays(7); setSelectedUser(null); loadUsers();
  };

  const handleUnban = async (id) => {
    await fetch(`${api}/api/admin/unban`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ targetId: id })
    });
    loadUsers();
  };

  const handleBadge = async () => {
    if (!selectedUser) return;
    await fetch(`${api}/api/admin/badge`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ targetId: selectedUser.id, badge })
    });
    setBadge(''); setSelectedUser(null); loadUsers();
  };

  return (
    <div className="admin-overlay">
      <div className="admin-panel">
        <div className="admin-header">
          <h2>👑 Админ-панель</h2>
          <button className="icon-btn" onClick={onClose}>✕</button>
        </div>
        <div className="admin-content">
          <div className="admin-users-list">
            <h3>Пользователи ({users.length})</h3>
            {users.map(u => (
              <div key={u.id} className={`admin-user-row ${selectedUser?.id === u.id ? 'active' : ''}`} onClick={() => setSelectedUser(u)}>
                <div className="admin-user-info">
                  <strong>{u.display_name}</strong> (@{u.username})
                  {u.badge && <span className="admin-badge">{u.badge}</span>}
                  {u.role === 'owner' && <span style={{color: 'gold', marginLeft: '5px'}}>👑</span>}
                </div>
                <div className="admin-user-status">
                  {u.is_banned ? <span style={{color: '#e17076'}}>Забанен</span> : <span style={{color: '#7bc862'}}>Активен</span>}
                </div>
              </div>
            ))}
          </div>
          <div className="admin-actions">
            {selectedUser ? (
              <>
                <h3>Управление: {selectedUser.display_name}</h3>
                <div className="admin-section">
                  <label>Выдать метку:</label>
                  <div style={{ display: 'flex', gap: '5px' }}>
                    <input value={badge} onChange={e => setBadge(e.target.value)} placeholder="Например: ⭐ Лучший друг" />
                    <button className="btn-small" onClick={handleBadge}>Выдать</button>
                  </div>
                </div>
                {!selectedUser.is_banned ? (
                  <div className="admin-section" style={{ marginTop: '20px' }}>
                    <label style={{ color: '#e17076' }}>Забанить:</label>
                    <input value={reason} onChange={e => setReason(e.target.value)} placeholder="Причина бана" style={{ marginBottom: '5px' }} />
                    <div style={{ display: 'flex', gap: '5px' }}>
                      <input type="number" value={days} onChange={e => setDays(e.target.value)} placeholder="Дней" style={{ width: '80px' }} />
                      <button className="btn-small btn-danger" onClick={handleBan}>Забанить</button>
                    </div>
                  </div>
                ) : (
                    <div className="admin-section" style={{ marginTop: '20px' }}>
                    <p style={{ color: '#e17076' }}>Причина: {selectedUser.ban_reason}</p>
                    <p style={{ color: '#e17076' }}>До: {selectedUser.ban_until ? new Date(selectedUser.ban_until).toLocaleDateString() : 'Навсегда'}</p>
                    <button className="btn-small btn-success" onClick={() => handleUnban(selectedUser.id)}>Разбанить</button>
                  </div>
                )}
              </>
            ) : <div className="admin-empty">Выберите пользователя</div>}
          </div>
        </div>
      </div>
    </div>
  );
}