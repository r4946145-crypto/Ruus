import { useState } from 'react';

export default function Auth({ onLogin, api }) {
  const [isReg, setIsReg] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      const url = isReg ? `${api}/api/register` : `${api}/api/login`;
      const body = isReg ? { username, password, displayName } : { username, password };
      const res = await fetch(url, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Ошибка');
      onLogin(data);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-logo">R</div>
        <h1>Russ</h1>
        <p className="auth-subtitle">{isReg ? 'Создайте аккаунт' : 'Войдите в аккаунт'}</p>
        <form onSubmit={submit}>
          {isReg && <input placeholder="Ваше имя" value={displayName} onChange={e => setDisplayName(e.target.value)} required />}
          <input placeholder="Логин" value={username} onChange={e => setUsername(e.target.value)} required />
          <input type="password" placeholder="Пароль" value={password} onChange={e => setPassword(e.target.value)} required />
          {error && <div className="error">{error}</div>}
          <button type="submit" disabled={loading}>{loading ? '...' : (isReg ? 'Зарегистрироваться' : 'Войти')}</button>
        </form>
        <p className="switch-mode">
          {isReg ? 'Уже есть аккаунт? ' : 'Нет аккаунта? '}
          <span onClick={() => { setIsReg(!isReg); setError(''); }}>{isReg ? 'Войти' : 'Регистрация'}</span>
        </p>
      </div>
    </div>
  );
}